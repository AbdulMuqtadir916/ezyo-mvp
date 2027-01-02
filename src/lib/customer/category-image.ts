import { photoUrl } from "@/lib/shop/photos";

/**
 * For a kind of shop that has no picture of its own yet. The first one that fits: the Super
 * Admin names the kinds, so this goes by words.
 */
const IMAGES: [RegExp, string][] = [
  [/meat|chicken|fish|mutton/i, "meat"],
  [/bak|cake|sweet/i, "bakery"],
  [/restaurant|food|tiffin/i, "restaurant"],
  [/dairy|milk/i, "dairy"],
  [/fruit|vegetable/i, "fruits"],
  [/grocer|kirana/i, "grocery"],
  [/general/i, "general"],
];

/** Null for a kind of shop without a picture: show an icon then. */
export function categoryImage(
  name: string,
  /** The picture that a Super Admin uploaded. */
  path: string | null,
): string | null {
  if (path) return photoUrl(path);
  const found = IMAGES.find(([words]) => words.test(name));
  return found ? `/categories/${found[1]}.webp` : null;
}
