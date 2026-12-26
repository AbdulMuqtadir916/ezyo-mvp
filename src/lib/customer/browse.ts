import * as Sentry from "@sentry/nextjs";
import {
  isOutOfStock,
  pathTo,
  type Category,
  type Item,
} from "@/lib/shop/catalogue";
import { getSupabase } from "@/lib/supabase/client";
import { describeError } from "@/lib/supabase/describe-error";
import type { Address } from "./addresses";
import { findCategory } from "./category-image";
import type { NearbyShop } from "./nearby-shops";

const NODE = "id, parent_id, name, image_urls, is_hidden";
const DETAILS = `brand, unit, variant_mode, mrp, selling_price, in_stock,
  size_variant(id, label, mrp, selling_price, in_stock, image_url),
  weight_config(unit, price_per_unit, min_qty, max_qty, step)`;
const ITEM = `${NODE}, product_details(${DETAILS})`;
const MOST_RESULTS = 200;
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

/**
 * Products at any depth that fit every word: with their name, their brand, or the name of a
 * category they are in. What has every word in its own name comes first.
 */
export async function searchProducts(
  shopId: string,
  text: string,
  categories: Category[],
) {
  const filters = toFilters(text, categories);
  // The brands come from the same table. Only with a name of its own can the details be
  // told from them, or the API can't sort the sizes.
  const columns = `${NODE}, details:product_details(${DETAILS})`;
  let named = visibleNodes(shopId, columns).eq("node_type", "product");
  let all = visibleNodes(shopId, withBrands(columns, filters)).eq(
    "node_type",
    "product",
  );
  for (const { brand, pattern, either } of filters) {
    named = named.ilike("name", pattern);
    all = all.ilike(`${brand}.brand`, pattern).or(either);
  }
  // Two lists, because each is cut off by name and not by how well it fits.
  const lists = await Promise.all(
    [named, all].map(async (products) => {
      const { data } = await products
        .order("name")
        .order("sort_order", { referencedTable: "details.size_variant" })
        .limit(MOST_RESULTS)
        .throwOnError();
      return data as unknown as (Omit<ShopItem, "product_details"> & {
        details: ShopItem["product_details"];
      })[];
    }),
  );
  const found = new Map(lists.flat().map((item) => [item.id, item]));
  return [...found.values()]
    .slice(0, MOST_RESULTS)
    .map(({ details, ...item }) => ({ ...item, product_details: details }));
}

/** One product or category that fits every word, for each of these shops that has one. */
export async function findShopsSelling(shopIds: string[], text: string) {
  const filters = toFilters(text);
  let nodes = getSupabase()
    .from("catalog_node")
    .select(withBrands("shop_id, name", filters))
    .in("shop_id", shopIds)
    .eq("is_visible", true)
    .or("node_type.eq.product,child_kind.neq.empty");
  for (const { brand, pattern, either } of filters) {
    nodes = nodes.ilike(`${brand}.brand`, pattern).or(either);
  }
  const { data } = await nodes.order("name").limit(500).throwOnError();
  const found = new Map<string, string>();
  for (const { shop_id, name } of data as unknown as ShopNode[]) {
    if (!found.has(shop_id)) found.set(shop_id, name);
  }
  return found;
}

type ShopNode = { shop_id: string; name: string };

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
    (data as ShopNode[])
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

/** A star ends a word like a space: the API reads it as %, and it cannot be escaped. */
const wordsOf = (text: string) => text.split(/[\s*]+/).filter(Boolean);

/** "Contains this word". %, _ and \ are ordinary characters in a search. */
const toPattern = (word: string) => `%${word.replace(/[\\%_]/g, "\\$&")}%`;

type Filter = { brand: string; pattern: string; either: string };

/**
 * What the API needs for each word. The brand is in another table, so it is joined once for
 * every word under a name of its own; "either" then asks whether that found anything.
 */
export function toFilters(text: string, categories: Category[] = []): Filter[] {
  const words = wordsOf(text);
  // Nearly every category has a single letter in its name. Beside a longer word it counts,
  // like the "&" in "Fruits & Vegetables".
  const hasLongWord = words.some((word) => word.length > 1);
  return words.map((word, index) => {
    const brand = `brand${index}`;
    const pattern = toPattern(word);
    const inside = hasLongWord ? categoriesWith(categories, word) : [];
    return {
      brand,
      pattern,
      either: [
        `name.ilike."${pattern.replace(/[\\"]/g, "\\$&")}"`,
        `${brand}.not.is.null`,
        ...(inside.length > 0 ? [`parent_id.in.(${inside.join()})`] : []),
      ].join(),
    };
  });
}

const withBrands = (columns: string, filters: Filter[]) =>
  [columns, ...filters.map(({ brand }) => `${brand}:product_details()`)].join();

/** The categories with products that have this word in their name, or are inside one that has. */
function categoriesWith(categories: Category[], word: string): string[] {
  const has = ({ name }: Category) =>
    name.toLowerCase().includes(word.toLowerCase());
  return categories
    .filter(({ child_kind }) => child_kind === "products")
    .map(({ id }) => id)
    .filter((id) => pathTo(categories, id)?.some(has));
}

/** Ids come from the address bar, and the database refuses one that is not a UUID. */
export function isId(text: string): boolean {
  return /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(text);
}
