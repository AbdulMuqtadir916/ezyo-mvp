import { formatPaise } from "@/lib/money";
import type { MyShop } from "@/lib/shop/my-shop";
import { getSupabase } from "@/lib/supabase/client";

export type Category = {
  id: string;
  parent_id: string | null;
  name: string;
  depth: number;
  child_kind: "empty" | "categories" | "products";
};

export type Size = {
  id: string;
  size_template_id: string;
  label: string;
  mrp: number;
  selling_price: number;
  in_stock: boolean;
  image_url: string | null;
};

export type ProductDetails = {
  brand: string | null;
  unit: string;
  variant_mode: "none" | "size" | "weight";
  mrp: number | null;
  selling_price: number | null;
  in_stock: boolean;
  size_variant: Size[];
  weight_config: {
    unit: "kg" | "litre";
    price_per_unit: number;
    min_qty: number;
    max_qty: number;
    step: number;
  } | null;
};

export type Item = {
  id: string;
  parent_id: string | null;
  name: string;
  /** Paths in the storage: photoUrl() makes a web address of one. */
  image_urls: string[];
  is_hidden: boolean;
  /** Where it is in Ezyo's list, when it was copied from there. */
  from_list_node_id?: string | null;
  /** Null for a category. */
  product_details: ProductDetails | null;
};

export type SizeList = {
  id: string;
  name: string;
  values: string[];
  owner_shop_id: string | null;
  linked_shop_category_ids: string[];
};

/** All categories of the shop: a few dozen, and enough to work out any path. */
export async function loadCategories(shopId: string): Promise<Category[]> {
  const { data } = await getSupabase()
    .from("catalog_node")
    .select("id, parent_id, name, depth, child_kind")
    .eq("shop_id", shopId)
    .eq("node_type", "category")
    .throwOnError();
  return data as unknown as Category[];
}

const selectItems = (shopId: string) =>
  getSupabase()
    .from("catalog_node")
    .select(
      `id, parent_id, name, image_urls, is_hidden, from_list_node_id, product_details(
        brand, unit, variant_mode, mrp, selling_price, in_stock,
        size_variant(id, size_template_id, label, mrp, selling_price, in_stock, image_url),
        weight_config(unit, price_per_unit, min_qty, max_qty, step)
      )`,
    )
    .eq("shop_id", shopId)
    .order("sort_order")
    .order("sort_order", { referencedTable: "product_details.size_variant" });

/** The items of one level in the seller's order. No parent means the top level. */
export async function loadItems(
  shopId: string,
  parentId: string | null,
): Promise<Item[]> {
  const items = selectItems(shopId);
  const { data } = await (
    parentId ? items.eq("parent_id", parentId) : items.is("parent_id", null)
  ).throwOnError();
  return data as unknown as Item[];
}

/** One item, or null when it is gone. */
export async function loadItem(
  shopId: string,
  id: string,
): Promise<Item | null> {
  const { data } = await selectItems(shopId)
    .eq("id", id)
    .maybeSingle()
    .throwOnError();
  return data as unknown as Item | null;
}

/** Every photo of an item, also those of its sizes, as paths. */
export function photosOf(item: Item): string[] {
  const sizes = item.product_details?.size_variant ?? [];
  return [...item.image_urls, ...sizes.flatMap((size) => size.image_url ?? [])];
}

/** The size lists this shop can use: first its own and those for its kind of shop, then the rest. */
export async function loadSizeLists(shop: MyShop) {
  const { data } = await getSupabase()
    .from("size_template")
    .select("id, name, values, owner_shop_id, linked_shop_category_ids")
    .or(`owner_shop_id.is.null,owner_shop_id.eq.${shop.id}`)
    .order("name")
    .throwOnError();
  const lists = data as SizeList[];
  const fits = (list: SizeList) =>
    list.owner_shop_id === shop.id ||
    list.linked_shop_category_ids.includes(shop.shop_category_id);
  return {
    main: lists.filter(fits),
    more: lists.filter((list) => !fits(list)),
  };
}

/** The categories from the top down to this one: none for the top level, null when it is gone. */
export function pathTo(
  categories: Category[],
  id: string | null,
): Category[] | null {
  const path: Category[] = [];
  for (let next = id; next; next = path[0].parent_id) {
    const category = categories.find((one) => one.id === next);
    if (!category) return null;
    path.unshift(category);
  }
  return path;
}

/**
 * Why a new category or product may not go in here (R2 and R3), so the form can say it
 * beforehand. The database checks it again and uses the same words.
 */
export function whyNotHere(parent?: Category): {
  category?: string;
  product?: string;
} {
  if (parent?.child_kind === "categories") {
    return {
      product:
        "This category holds sub-categories. Add the product inside one of them.",
    };
  }
  if (parent?.child_kind === "products") {
    return {
      category:
        "This category holds products. Add a new sub-category elsewhere or move the products first.",
    };
  }
  return parent?.depth === 5 ? { category: "Maximum depth reached." } : {};
}

/**
 * The same for an item that is in there already, and may change from one to the other.
 * alone: nothing else is in its category, so nothing there decides what it has to be.
 */
export function whyNotChange(
  categories: Category[],
  item: Pick<Item, "id" | "parent_id">,
  alone: boolean,
): ReturnType<typeof whyNotHere> {
  const self = categories.find((one) => one.id === item.id);
  if (self && self.child_kind !== "empty") {
    return { product: "Empty this category first." };
  }
  const parent = categories.find((one) => one.id === item.parent_id);
  return whyNotHere(
    parent && alone ? { ...parent, child_kind: "empty" } : parent,
  );
}

/** The price in one line: "₹40 / piece", "3 sizes, from ₹90". */
export function priceLine(product: ProductDetails): string {
  if (product.variant_mode === "size") {
    const prices = product.size_variant.map((size) => size.selling_price);
    const lowest = Math.min(...prices);
    const from = prices.some((price) => price !== lowest) ? "from " : "";
    return `${prices.length} ${prices.length === 1 ? "size" : "sizes"}, ${from}${formatPaise(lowest)}`;
  }
  const price =
    product.weight_config?.price_per_unit ?? product.selling_price ?? 0;
  return `${formatPaise(price)} / ${product.unit}`;
}

/** Out of stock as a whole, or in every size. */
export function isOutOfStock(product: ProductDetails): boolean {
  return (
    !product.in_stock ||
    (product.variant_mode === "size" &&
      product.size_variant.every((size) => !size.in_stock))
  );
}
