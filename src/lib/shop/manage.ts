import { getSupabase } from "@/lib/supabase/client";

/** The top level has no id and an empty path. */
export type MoveTarget = { id: string | null; path: string[] };

/** One database function call. It throws what the seller should read. */
async function call(name: string, details: Record<string, unknown>) {
  const { data } = await getSupabase().rpc(name, details).throwOnError();
  return data as unknown;
}

export const setHidden = (id: string, hidden: boolean) =>
  call("set_hidden", { node_id: id, hidden });

/** Of the whole product, or of one size. Each keeps its own switch. */
export const setStock = (id: string, inStock: boolean, sizeId?: string) =>
  call("set_stock", {
    node_id: id,
    in_stock: inStock,
    size_id: sizeId ?? null,
  });

/** Only the places where the rules allow this item. */
export const loadMoveTargets = async (id: string) =>
  (await call("move_targets", { node_id: id })) as MoveTarget[];

export const moveItem = (id: string, parentId: string | null) =>
  call("move_node", { node_id: id, new_parent_id: parentId });

export const deleteItem = (id: string) => call("delete_node", { node_id: id });

/** ids is the whole level, from top to bottom. */
export const saveOrder = (
  shopId: string,
  parentId: string | null,
  ids: string[],
) =>
  call("reorder_level", {
    shop_id: shopId,
    parent_id: parentId,
    node_ids: ids,
  });
