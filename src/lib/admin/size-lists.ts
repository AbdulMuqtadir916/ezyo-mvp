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

/** Adds a list, or changes the one with this id. A size that is used has to stay. */
export async function savePreset(list: Omit<SizeList, "owner_shop_id">) {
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
