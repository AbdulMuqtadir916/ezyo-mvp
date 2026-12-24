import { getSupabase } from "@/lib/supabase/client";
import { retell } from "./retell";

const TAKEN = "There is a category with this name already.";

export type ShopCategory = { id: string; name: string };

export async function loadShopCategories(): Promise<ShopCategory[]> {
  const { data } = await getSupabase()
    .from("shop_category")
    .select("id, name")
    .order("name")
    .throwOnError();
  return data;
}

/** What is wrong with a name. others are the names there are already. */
export function categoryNameProblem(name: string, others: string[]) {
  const wanted = name.trim().toLowerCase();
  if (!wanted) return "Enter a name.";
  return others.some((other) => other.toLowerCase() === wanted)
    ? TAKEN
    : undefined;
}

/** Adds it, or changes the one with this id. */
export async function saveShopCategory({ id, name }: ShopCategory) {
  await retell(
    getSupabase()
      .from("shop_category")
      .upsert({ id, name: name.trim() })
      .throwOnError(),
    { "23505": TAKEN },
  );
}

export async function deleteShopCategory(id: string) {
  await retell(
    getSupabase().from("shop_category").delete().eq("id", id).throwOnError(),
    { "23503": "There are shops in this category. Move them first." },
  );
}
