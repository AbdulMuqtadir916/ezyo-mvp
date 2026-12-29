import { getSupabase } from "@/lib/supabase/client";

export type ActivityType =
  "orders" | "products" | "staff" | "shop" | "subscription";

export type Row = Record<string, unknown>;

/** One row of a table, before and after it was saved. */
export type Change = {
  entity: string;
  id: string | null;
  action: "insert" | "update" | "delete";
  before: Row | null;
  after: Row | null;
};

/** Everything of one type that was saved together. */
export type Entry = {
  at: string;
  shop: string | null;
  /** Null when an order ran out of time, or a rider of a delivery partner moved it on. */
  who: string | null;
  type: ActivityType;
  order_id: string | null;
  changes: Change[];
};

/** What the ids in the rows stand for. */
export type Names = Record<string, string>;

export type Filter = {
  /** Only the Super Admin may leave it out, for every shop. */
  shopId?: string;
  personId?: string;
  type?: ActivityType;
};

export type Choice = { id: string; name: string };

/** The newest entries, or the ones after a page: send the `next` of that page. */
export async function loadActivity(
  { shopId, personId, type }: Filter,
  olderThan?: string,
) {
  const { data } = await getSupabase()
    .rpc("read_activity", {
      shop_id: shopId,
      actor_id: personId,
      type,
      older_than: olderThan,
    })
    .throwOnError();
  return data as { entries: Entry[]; names: Names; next: string | null };
}

/** Whose changes there are. Customers who only ordered are left out. */
export async function loadPeople(shopId?: string): Promise<Choice[]> {
  const { data } = await getSupabase()
    .rpc("activity_people", { shop_id: shopId })
    .throwOnError();
  return data as Choice[];
}

/** For the Super Admin, to narrow the log down to one shop. */
export async function loadShops(): Promise<Choice[]> {
  const { data } = await getSupabase()
    .from("shop")
    .select("id, name")
    .order("name")
    .throwOnError();
  return data;
}
