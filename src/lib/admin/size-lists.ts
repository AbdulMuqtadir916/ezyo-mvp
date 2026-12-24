import type { SizeList } from "@/lib/shop/catalogue";
import { getSupabase } from "@/lib/supabase/client";
import { retell } from "./retell";

/** Ezyo's own lists, which every shop can use. */
export async function loadPresets(): Promise<SizeList[]> {
  const { data } = await getSupabase()
    .from("size_template")
    .select("id, name, values, owner_shop_id, linked_shop_category_ids")
    .is("owner_shop_id", null)
    .order("name")
    .throwOnError();
  return data as SizeList[];
}

/** The sizes that products of any shop still have, out of these. */
async function usedSizes(listId: string, sizes: string[]) {
  if (sizes.length === 0) return [];
  const { data } = await getSupabase()
    .from("size_variant")
    .select("label")
    .eq("size_template_id", listId)
    .in("label", sizes)
    .throwOnError();
  return [...new Set(data.map(({ label }) => label as string))];
}

/** Adds a list, or changes the one with this id. before are its sizes until now. */
export async function savePreset(
  list: Omit<SizeList, "owner_shop_id">,
  before: string[] = [],
) {
  // A product with a size that is not on its list can't be saved any more.
  const used = await usedSizes(
    list.id,
    before.filter((size) => !list.values.includes(size)),
  );
  if (used.length > 0) {
    throw Object.assign(
      new Error(
        `Products still use ${used.join(", ")}, so that has to stay in the list.`,
      ),
      { code: "PT422" },
    );
  }
  await getSupabase()
    .from("size_template")
    .upsert({ ...list, name: list.name.trim(), owner_shop_id: null })
    .throwOnError();
}

export async function deletePreset(id: string) {
  await retell(
    getSupabase().from("size_template").delete().eq("id", id).throwOnError(),
    { "23503": "Products still use these sizes, so the list has to stay." },
  );
}
