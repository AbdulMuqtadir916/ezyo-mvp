import type { SizeList } from "@/lib/shop/catalogue";
import { getSupabase } from "@/lib/supabase/client";

/** Anything longer is probably more than one size, without a comma. */
const LONGEST_SIZE = 20;

/** Without spaces around it, and with only one between two words. */
const tidy = (text: string) => text.trim().replace(/\s+/g, " ");

/** The sizes in a text such as "2.2, 2.4, 2.6", each of them once. */
export function toSizes(text: string): string[] {
  const sizes = new Map<string, string>();
  // \u060c is the comma of an Urdu keyboard.
  for (const part of text.split(/[,\u060c]/)) {
    const size = tidy(part);
    const key = size.toLowerCase();
    if (size && !sizes.has(key)) sizes.set(key, size);
  }
  return [...sizes.values()];
}

/** What is wrong with a new list. lists are the ones there are already. */
export function checkSizeList(
  name: string,
  sizes: string[],
  lists: SizeList[],
): { name?: string; sizes?: string } {
  const problems: ReturnType<typeof checkSizeList> = {};
  const isTaken = lists.some(
    (list) => list.name.toLowerCase() === tidy(name).toLowerCase(),
  );
  if (!tidy(name)) problems.name = "Enter a name.";
  else if (isTaken)
    problems.name = "There is a type of size with this name already.";
  const tooLong = sizes.find((size) => size.length > LONGEST_SIZE);
  if (sizes.length === 0) problems.sizes = "Enter at least one size.";
  else if (tooLong) {
    problems.sizes = `"${tooLong.slice(0, LONGEST_SIZE)}…" is too long for one size. Is a comma missing?`;
  }
  return problems;
}

/** Saves a list for the whole shop. With the same id, a second try changes the first one. */
export async function saveSizeList(
  shopId: string,
  id: string,
  name: string,
  sizes: string[],
): Promise<SizeList> {
  const list: SizeList = {
    id,
    name: tidy(name),
    values: sizes,
    owner_shop_id: shopId,
    linked_shop_category_ids: [],
  };
  await getSupabase().from("size_template").upsert(list).throwOnError();
  return list;
}
