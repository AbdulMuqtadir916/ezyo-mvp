import { expect, it } from "vitest";
import type { NearbyShop } from "./nearby-shops";
import { isOfKind, kindsOf } from "./shop-kinds";

const shop = (category: string, order: number, isHidden = false) =>
  ({
    category_id: category.toLowerCase(),
    category,
    category_image_url: null,
    category_sort_order: order,
    category_is_hidden: isHidden,
  }) as NearbyShop;

it("lists each kind once, in the order of the Super Admin", () => {
  const shops = [
    shop("Clothing", 3),
    shop("Meat", 1),
    shop("Bakery", 3),
    shop("Meat", 1),
    shop("Flowers", 0, true),
  ];
  expect(kindsOf(shops).map(({ name }) => name)).toEqual([
    "Meat",
    "Bakery",
    "Clothing",
  ]);
});

it("knows a category by the words, or else by the name", () => {
  const dairy = { name: "Dairy", find_words: ["dairy", "milk"] };
  expect(isOfKind("Milk and curd", dairy)).toBe(true);
  expect(isOfKind("Snacks", dairy)).toBe(false);
  const flowers = { name: "Flowers", find_words: [] };
  expect(isOfKind("Fresh flowers", flowers)).toBe(true);
  expect(isOfKind("Milk", flowers)).toBe(false);
});
