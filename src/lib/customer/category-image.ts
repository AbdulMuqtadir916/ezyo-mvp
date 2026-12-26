/** The first one that fits. The Super Admin names the categories, so this goes by words. */
const IMAGES: [RegExp, string][] = [
  [/meat|chicken|fish|mutton/i, "meat"],
  [/bak|cake|sweet/i, "bakery"],
  [/restaurant|food|tiffin/i, "restaurant"],
  [/dairy|milk/i, "dairy"],
  [/fruit|vegetable/i, "fruits"],
  [/grocer|kirana/i, "grocery"],
  [/general/i, "general"],
];

/** Before it is known which shops there are: a name for each picture. */
export const STARTERS = [
  "Grocery",
  "Fruits",
  "Dairy",
  "Bakery",
  "Meat",
  "Food",
  "General",
];

/** The category with this name, or else with the same picture: "Meat" is "Meat and fish". */
export function findCategory(categories: string[], name: string) {
  const image = categoryImage(name);
  return (
    categories.find((one) => one === name) ??
    categories.find((one) => image !== null && categoryImage(one) === image) ??
    null
  );
}

/** Null for a category without a picture: show an icon then. */
export function categoryImage(category: string): string | null {
  const found = IMAGES.find(([words]) => words.test(category));
  return found ? `/categories/${found[1]}.webp` : null;
}
