import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { categoryImage, findCategory, STARTERS } from "./category-image";

it.each([
  ...["Grocery", "Meat & Fish", "Bakery", "Dairy", "Fruits", "Restaurant"],
  ...STARTERS,
])("%s has a picture that exists", (category) => {
  expect(existsSync(`public${categoryImage(category)}`)).toBe(true);
});

it("has none for other categories", () => {
  expect(categoryImage("Fashion")).toBeNull();
});

it("finds the category that was tapped before the shops were known", () => {
  const categories = ["Clothing", "Fruit shop", "Meat and fish"];
  expect(findCategory(categories, "Meat")).toBe("Meat and fish");
  expect(findCategory(categories, "Clothing")).toBe("Clothing");
  expect(findCategory(categories, "Bakery")).toBeNull();
  // Two categories without a picture are not the same.
  expect(findCategory(categories, "Footwear")).toBeNull();
});
