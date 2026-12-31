import { getSupabase } from "@/lib/supabase/client";
import type { NearbyShop } from "./nearby-shops";

/** A kind of shop on Home, such as "Bakery". */
export type ShopKind = {
  id: string;
  name: string;
  image_url: string | null;
  sort_order: number;
  /** Categories inside a shop with one of these in their name are of this kind too. */
  find_words: string[];
};

/** Every kind of shop that is shown, in the order of the Super Admin. */
export async function loadShopKinds() {
  const { data } = await getSupabase()
    .rpc("shown_shop_categories")
    .throwOnError();
  return data as ShopKind[];
}

/** The kinds of these shops, without the hidden ones. */
export function kindsOf(shops: NearbyShop[]): ShopKind[] {
  const kinds = new Map(
    shops
      .filter((shop) => !shop.category_is_hidden)
      .map((shop) => [
        shop.category_id,
        {
          id: shop.category_id,
          name: shop.category,
          image_url: shop.category_image_url,
          sort_order: shop.category_sort_order,
          // The chosen kind stays when the place changes, maybe to one without such a shop.
          find_words: shop.category_find_words,
        },
      ]),
  );
  return [...kinds.values()].sort(
    (a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name),
  );
}

type Findable = Pick<ShopKind, "name" | "find_words">;

/** Does this category inside a shop belong to the kind? "Milk and curd" is Dairy. */
export function isOfKind(category: string, { name, find_words }: Findable) {
  const words = find_words.length > 0 ? find_words : [name];
  return words.some((word) =>
    category.toLowerCase().includes(word.toLowerCase()),
  );
}
