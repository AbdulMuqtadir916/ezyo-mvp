import { deleteUnusedPhotos, uploadPhoto, type Photo } from "@/lib/shop/photos";
import { getSupabase } from "@/lib/supabase/client";
import { retell } from "./retell";

const TAKEN = "There is a category with this name already.";

/** A kind of shop. */
export type ShopCategory = {
  id: string;
  name: string;
  /** The path of the picture. */
  image_url: string | null;
  sort_order: number;
  is_hidden: boolean;
  find_words: string[];
};

/** All of them, also the hidden ones, in the order that customers see. */
export async function loadShopCategories(): Promise<ShopCategory[]> {
  const { data } = await getSupabase()
    .from("shop_category")
    .select("id, name, image_url, sort_order, is_hidden, find_words")
    .order("sort_order")
    .order("name")
    .throwOnError();
  return data;
}

/** A new one, after the others. */
export function newShopCategory(others: ShopCategory[]): ShopCategory {
  return {
    id: crypto.randomUUID(),
    name: "",
    image_url: null,
    sort_order: Math.max(0, ...others.map((one) => one.sort_order)) + 1,
    is_hidden: false,
    find_words: [],
  };
}

/** What is wrong with a name. others are the names there are already. */
export function categoryNameProblem(name: string, others: string[]) {
  const wanted = name.trim().toLowerCase();
  if (!wanted) return "Enter a name.";
  return others.some((other) => other.toLowerCase() === wanted)
    ? TAKEN
    : undefined;
}

/** "Milk, dairy,, milk" becomes ["milk", "dairy"]. */
export function toFindWords(text: string) {
  const words = text.split(",").map((word) => word.trim().toLowerCase());
  return [...new Set(words.filter(Boolean))];
}

type Changes = {
  name: string;
  words: string;
  isShown: boolean;
  photo: Photo | undefined;
};

/** Adds it, or changes the one with this id. */
export async function saveShopCategory(
  category: ShopCategory,
  { name, words, isShown, photo }: Changes,
) {
  const image_url = photo ? await uploadPhoto("ezyo", photo) : null;
  const { id, image_url: before, sort_order } = category;
  await retell(
    getSupabase()
      .from("shop_category")
      .upsert({
        id,
        name: name.trim(),
        image_url,
        is_hidden: !isShown,
        find_words: toFindWords(words),
        // Someone else may have changed the order of the ones that are there.
        ...(category.name ? {} : { sort_order }),
      })
      .throwOnError(),
    { "23505": TAKEN },
  );
  if (before && before !== image_url) void deleteUnusedPhotos([before]);
}

/** ids go from first to last. */
export async function saveCategoryOrder(ids: string[]) {
  await getSupabase()
    .rpc("reorder_shop_categories", { category_ids: ids })
    .throwOnError();
}

export async function deleteShopCategory({ id, image_url }: ShopCategory) {
  await retell(
    getSupabase().from("shop_category").delete().eq("id", id).throwOnError(),
    {
      "23503":
        "There are shops, items or fields in this category. Hide it instead.",
    },
  );
  if (image_url) void deleteUnusedPhotos([image_url]);
}
