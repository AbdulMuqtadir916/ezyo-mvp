import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { categoryImage } from "./category-image";

it.each(["Grocery", "Meat & Fish", "Bakery", "Dairy", "Fruits", "Restaurant"])(
  "%s has a picture that exists",
  (category) => {
    expect(existsSync(`public${categoryImage(category)}`)).toBe(true);
  },
);

it("has none for other categories", () => {
  expect(categoryImage("Fashion")).toBeNull();
});
