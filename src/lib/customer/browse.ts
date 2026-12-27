import * as Sentry from "@sentry/nextjs";
import { isOutOfStock, type Category, type Item } from "@/lib/shop/catalogue";
import { getSupabase } from "@/lib/supabase/client";
import { describeError } from "@/lib/supabase/describe-error";
import type { Address } from "./addresses";
import { findCategory } from "./category-image";
import type { NearbyShop } from "./nearby-shops";

const ITEM = `id, parent_id, name, image_urls, is_hidden, product_details(
  brand, unit, variant_mode, mrp, selling_price, in_stock,
  size_variant(id, label, mrp, selling_price, in_stock, image_url),
  weight_config(unit, price_per_unit, min_qty, max_qty, step)
)`;
/** The address of a request with many more gets too long for the API. */
const MOST_IDS = 100;
const MOST_RECENT = 10;
/** Enough to find those ten, unless someone orders the same few things every time. */
const ORDERS_TO_LOOK_AT = 20;
const LONGEST_WAIT_MS = 1000;
/** Two rows on a wide screen. */
const MOST_ALIKE = 8;

export type ShopItem = Item & { parent_id: string | null };

/** The database hides hidden items from customers, but not from the shop's own staff.
 * is_visible does, and it is false for everything inside a hidden category too. */
const visibleNodes = (shopId: string, columns: string) =>
  getSupabase()
    .from("catalog_node")
    .select(columns)
    .eq("shop_id", shopId)
    .eq("is_visible", true);

const SIZES = { referencedTable: "product_details.size_variant" };

/** The shop as seen from this place. Null when it does not deliver there. */
export async function loadShop(
  shopId: string,
  { lat, lng }: Pick<Address, "lat" | "lng">,
) {
  const { data } = await getSupabase()
    .rpc("nearby_shops", { lat, lng })
    .eq("id", shopId)
    .maybeSingle()
    .throwOnError();
  return data as NearbyShop | null;
}

export async function loadVisibleCategories(shopId: string) {
  const { data } = await visibleNodes(
    shopId,
    "id, parent_id, name, depth, child_kind",
  )
    .eq("node_type", "category")
    .order("sort_order")
    .order("name")
    .throwOnError();
  return data as unknown as Category[];
}

/** One level in the seller's order. No parent means the top level. */
export async function loadLevel(shopId: string, parentId: string | null) {
  const nodes = visibleNodes(shopId, ITEM);
  const { data } = await (
    parentId ? nodes.eq("parent_id", parentId) : nodes.is("parent_id", null)
  )
    .order("sort_order")
    .order("name")
    .order("sort_order", SIZES)
    .throwOnError();
  return data as unknown as ShopItem[];
}

/** One product, or null when it is gone or hidden. */
export async function loadProduct(shopId: string, id: string) {
  const { data } = await visibleNodes(shopId, ITEM)
    .eq("node_type", "product")
    .eq("id", id)
    .order("sort_order", SIZES)
    .maybeSingle()
    .throwOnError();
  return data as unknown as ShopItem | null;
}

/** What else can be ordered from the category of this product, and what that is called. */
export async function loadMoreLike(
  shopId: string,
  { id, parent_id }: ShopItem,
) {
  const [level, category] = await Promise.all([
    loadLevel(shopId, parent_id),
    parent_id ? loadName(shopId, parent_id) : null,
  ]);
  return { category, items: pickAlike(level, id) };
}

async function loadName(shopId: string, id: string) {
  const { data } = await visibleNodes(shopId, "name")
    .eq("id", id)
    .maybeSingle()
    .throwOnError();
  return (data as unknown as { name: string } | null)?.name ?? null;
}

/** The first ones beside this product, in the seller's order. */
export function pickAlike(level: ShopItem[], productId: string): ShopItem[] {
  return level
    .filter(
      ({ id, product_details }) =>
        id !== productId && product_details && !isOutOfStock(product_details),
    )
    .slice(0, MOST_ALIKE);
}

/** Everything the shop sells, category by category, as its catalogue goes. */
export async function loadAllProducts(shopId: string, categories: Category[]) {
  const { data } = await visibleNodes(shopId, ITEM)
    .eq("node_type", "product")
    .order("sort_order")
    .order("name")
    .order("sort_order", SIZES)
    .throwOnError();
  return inTreeOrder(data as unknown as ShopItem[], categories);
}

/** Keeps the order inside a category. The categories are in the seller's order too. */
export function inTreeOrder<T extends { parent_id: string | null }>(
  products: T[],
  categories: Pick<Category, "id" | "parent_id">[],
): T[] {
  const places = new Map<string | null, number>([[null, 0]]);
  const visit = (parentId: string | null) => {
    for (const { id, parent_id } of categories) {
      if (parent_id !== parentId) continue;
      places.set(id, places.size);
      visit(id);
    }
  };
  visit(null);
  const place = (item: T) => places.get(item.parent_id) ?? places.size;
  return [...products].sort((a, b) => place(a) - place(b));
}

/** The first photo of each of these products that has one. */
export async function loadPhotos(productIds: string[]) {
  const { data } = await getSupabase()
    .from("catalog_node")
    .select("id, image_urls")
    .in("id", productIds)
    .throwOnError();
  const nodes = data as { id: string; image_urls: string[] }[];
  return new Map(nodes.map(({ id, image_urls }) => [id, image_urls[0]]));
}

/** These products, in this order. Not those that are gone or hidden by now. */
export async function loadProducts(shopId: string, ids: string[]) {
  const parts: string[][] = [];
  for (let start = 0; start < ids.length; start += MOST_IDS) {
    parts.push(ids.slice(start, start + MOST_IDS));
  }
  const loaded = await Promise.all(
    parts.map((part) =>
      visibleNodes(shopId, ITEM)
        .in("id", part)
        .order("sort_order", SIZES)
        .throwOnError(),
    ),
  );
  const items = loaded.flatMap(({ data }) => data as unknown as ShopItem[]);
  const byId = new Map(items.map((item) => [item.id, item]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

/** Which of these shops have such a category in their catalogue, with something in it. */
export async function findShopsWith(shopIds: string[], category: string) {
  const { data } = await getSupabase()
    .from("catalog_node")
    .select("shop_id, name")
    .in("shop_id", shopIds)
    .eq("is_visible", true)
    .eq("node_type", "category")
    .neq("child_kind", "empty")
    .throwOnError();
  return new Set(
    (data as { shop_id: string; name: string }[])
      .filter(({ name }) => findCategory([name], category) !== null)
      .map(({ shop_id }) => shop_id),
  );
}

type PastOrder = { order_item: { catalog_node: ShopItem | null }[] };

/** What this person ordered from the shop before, as far as they can order it now. */
export async function loadRecentlyOrdered(customerId: string, shopId: string) {
  // Staff may read all orders of their shop, so ask for the person's own.
  const { data } = await getSupabase()
    .from("order")
    .select(`order_item(catalog_node(${ITEM}))`)
    .eq("customer_id", customerId)
    .eq("shop_id", shopId)
    // An item that does not match comes back as null, like a deleted one.
    .eq("order_item.catalog_node.is_visible", true)
    .order("created_at", { ascending: false })
    .limit(ORDERS_TO_LOOK_AT)
    .order("name_snapshot", { referencedTable: "order_item" })
    .order("sort_order", {
      referencedTable: `order_item.catalog_node.${SIZES.referencedTable}`,
    })
    .throwOnError();
  return pickRecent(data as unknown as PastOrder[]);
}

/** Every product once, where its latest order puts it. */
export function pickRecent(orders: PastOrder[]): ShopItem[] {
  const products = new Map<string, ShopItem>();
  for (const { catalog_node: item } of orders.flatMap(
    (order) => order.order_item,
  )) {
    // A category can have been a product when it was ordered.
    if (item?.product_details && !isOutOfStock(item.product_details)) {
      products.set(item.id, item);
    }
  }
  return [...products.values()].slice(0, MOST_RECENT);
}

/** Items with what the person ordered before. That is an extra: the page opens without it
 * when it fails, or takes a second longer than the items. */
export async function withRecent(
  items: Promise<ShopItem[]>,
  recent: Promise<ShopItem[]>,
) {
  const recentOrNone = recent.catch((error) => {
    if (describeError(error).unexpected) Sentry.captureException(error);
    return [];
  });
  const loaded = await items;
  const tooLate = new Promise<ShopItem[]>((resolve) => {
    setTimeout(resolve, LONGEST_WAIT_MS, []);
  });
  return {
    items: loaded,
    recent: await Promise.race([recentOrNone, tooLate]),
  };
}

/** Ids come from the address bar, and the database refuses one that is not a UUID. */
export function isId(text: string): boolean {
  return /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(text);
}
