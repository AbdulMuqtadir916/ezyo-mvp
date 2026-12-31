import type { ListDetails } from "@/lib/admin/ezyo-lists";
import { getSupabase } from "@/lib/supabase/client";

/** Something in Ezyo's list, as a shop sees it. */
export type ListEntry = {
  id: string;
  name: string;
  image_url: string | null;
  /** How many items can be chosen, in it at any depth. An item counts itself. */
  available: number;
  /** How many the shop has already, for sale or waiting for a price. */
  in_shop: number;
  /** Null for a category. */
  details: ListDetails | null;
};

type ListLevel = {
  /** The time of the first answer. What is published later is left out. */
  as_of: string;
  /** The shop has no products yet, and none that wait for a price. */
  is_empty: boolean;
  nodes: ListEntry[];
};

/** An item that a shop chose and that needs a price. */
export type WaitingItem = Pick<
  ListDetails,
  "variant_mode" | "unit" | "sizes" | "min_qty" | "max_qty" | "step"
> & {
  id: string;
  name: string;
  image_urls: string[];
  /** The categories above it, from the top. */
  path: { id: string; name: string }[];
};

/** Where the screens are: for the seller, and for the Super Admin who fills a shop. */
export type FillLinks = { choose: string; prices: string; back: string };

export const SELLER_LINKS: FillLinks = {
  choose: "/shop/products/choose",
  prices: "/shop/products/prices",
  back: "/shop/products",
};

export const adminLinks = (shopId: string): FillLinks => ({
  choose: `/admin/shops/choose?shop=${shopId}`,
  prices: `/admin/shops/prices?shop=${shopId}`,
  back: `/admin/shops?id=${shopId}`,
});

// Reading --------------------------------------------------------------------------

/** One level of the list. No parent means the top level. */
export async function loadListForShop(
  shopId: string,
  parentId: string | null = null,
  asOf: string | null = null,
) {
  const { data } = await getSupabase()
    .rpc("list_for_shop", { shop_id: shopId, parent_id: parentId, as_of: asOf })
    .throwOnError();
  return data as ListLevel;
}

/** What is left to do for a shop: choose items, or fill in prices. */
export async function loadFilling(shopId: string) {
  const [list, waiting] = await Promise.all([
    loadListForShop(shopId),
    getSupabase()
      .from("waiting_item")
      .select("id", { count: "exact", head: true })
      .eq("shop_id", shopId)
      .throwOnError(),
  ]);
  return {
    hasList: list.nodes.length > 0,
    isEmpty: list.is_empty,
    waiting: waiting.count ?? 0,
  };
}

/** In the order of Ezyo's list. */
export async function loadWaitingItems(shopId: string) {
  const { data } = await getSupabase()
    .from("waiting_item")
    .select(
      "id, name, image_urls, path, variant_mode, unit, sizes, min_qty, max_qty, step",
    )
    .eq("shop_id", shopId)
    .order("sort_order")
    .throwOnError();
  return data as WaitingItem[];
}

/** The items under the names of their categories, such as "Mutton › With bones". */
export function byCategory(items: WaitingItem[]) {
  const groups = new Map<
    string,
    { key: string; title: string; items: WaitingItem[] }
  >();
  for (const item of items) {
    const key = item.path.at(-1)?.id ?? "";
    const title = item.path.map(({ name }) => name).join(" › ");
    const group = groups.get(key) ?? { key, title, items: [] };
    group.items.push(item);
    groups.set(key, group);
  }
  return [...groups.values()];
}

/** What the price is for: "kg", "size" or "pack". */
export const pricedBy = (item: Pick<WaitingItem, "variant_mode" | "unit">) =>
  item.variant_mode === "size" ? "size" : item.unit;

// Ticks ------------------------------------------------------------------------------

/**
 * Only the ticks that were changed. For everything else the nearest one above it counts, or how
 * the screen started. So the items of a category that was never opened are known too.
 */
export type Ticks = {
  start: boolean;
  changed: ReadonlyMap<
    string,
    { on: boolean; above: string[]; available: number }
  >;
};

/** Whether everything in it is ticked, as far as nothing below it was changed. */
function isOn({ start, changed }: Ticks, id: string, above: string[]) {
  const nearest = [...above, id].findLast((one) => changed.has(one));
  return nearest === undefined ? start : changed.get(nearest)!.on;
}

/** How many items are ticked in here. above has the ids of the categories from the top down. */
export function countTicked(
  ticks: Ticks,
  { id, available }: Pick<ListEntry, "id" | "available">,
  above: string[],
): number {
  let count = isOn(ticks, id, above) ? available : 0;
  for (const [below, tick] of ticks.changed) {
    if (!tick.above.includes(id)) continue;
    // What this one changed, compared to what is above it.
    const parent = tick.above.at(-1)!;
    const was = isOn(ticks, parent, tick.above.slice(0, -1));
    if (below !== id && tick.on !== was) {
      count += tick.on ? tick.available : -tick.available;
    }
  }
  return count;
}

/** Ticks everything in here, or nothing. */
export function setTick(
  ticks: Ticks,
  { id, available }: Pick<ListEntry, "id" | "available">,
  above: string[],
  on: boolean,
): Ticks {
  const changed = new Map(
    [...ticks.changed].filter(
      ([other, tick]) => other !== id && !tick.above.includes(id),
    ),
  );
  if (isOn({ ...ticks, changed }, id, above) !== on) {
    changed.set(id, { on, above, available });
  }
  return { ...ticks, changed };
}

// Changing -----------------------------------------------------------------------------

/** Copies what is ticked. Items with an MRP are for sale at once, the others wait. */
export async function fillShop(shopId: string, ticks: Ticks, asOf: string) {
  const { data } = await getSupabase()
    .rpc("fill_shop", {
      shop_id: shopId,
      start_with_all: ticks.start,
      changed_ticks: Object.fromEntries(
        [...ticks.changed].map(([id, { on }]) => [id, on]),
      ),
      as_of: asOf,
    })
    .throwOnError();
  return data as { added: number; waiting: number };
}

/** True when it went to the top level: the shop's category does not take it any more. */
export async function priceWaitingItem(id: string, price: number) {
  const { data } = await getSupabase()
    .rpc("price_waiting_item", { id, price })
    .throwOnError();
  return data as boolean;
}

export async function dropWaitingItem(id: string) {
  await getSupabase().rpc("drop_waiting_item", { id }).throwOnError();
}
