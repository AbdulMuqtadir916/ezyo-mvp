import { describe, expect, it } from "vitest";
import {
  isOutOfStock,
  pathTo,
  priceLine,
  whyNotHere,
  type Category,
  type ProductDetails,
} from "./catalogue";

const category = (
  id: string,
  parent_id: string | null,
  rest: Partial<Category> = {},
): Category => ({
  id,
  parent_id,
  name: id,
  depth: 1,
  child_kind: "empty",
  ...rest,
});

const product = (rest: Partial<ProductDetails>): ProductDetails => ({
  unit: "piece",
  variant_mode: "none",
  selling_price: 4000,
  in_stock: true,
  size_variant: [],
  weight_config: null,
  ...rest,
});

describe("pathTo", () => {
  const categories = [
    category("leafy", "vegetables"),
    category("vegetables", null),
  ];

  it("lists the categories from the top down", () => {
    expect(pathTo(categories, "leafy")?.map((one) => one.id)).toEqual([
      "vegetables",
      "leafy",
    ]);
    expect(pathTo(categories, null)).toEqual([]);
  });

  it("notices a category that is gone", () => {
    expect(pathTo(categories, "deleted")).toBeNull();
  });
});

describe("whyNotHere", () => {
  it("allows both at the top level and in an empty category", () => {
    expect(whyNotHere()).toEqual({});
    expect(whyNotHere(category("new", null))).toEqual({});
  });

  it("keeps categories and products apart (R2) and stops at five levels (R3)", () => {
    expect(
      Object.keys(whyNotHere(category("a", null, { child_kind: "products" }))),
    ).toEqual(["category"]);
    expect(
      Object.keys(
        whyNotHere(category("a", null, { child_kind: "categories" })),
      ),
    ).toEqual(["product"]);
    expect(whyNotHere(category("a", "b", { depth: 5 }))).toEqual({
      category: "Maximum depth reached.",
    });
  });
});

it("shows the price in one line", () => {
  const sizes = (...prices: number[]) =>
    product({
      variant_mode: "size",
      selling_price: null,
      size_variant: prices.map((selling_price) => ({
        selling_price,
        in_stock: true,
      })),
    });
  expect(
    [
      product({}),
      product({
        unit: "kg",
        variant_mode: "weight",
        selling_price: null,
        weight_config: { price_per_unit: 8050 },
      }),
      sizes(9000, 12000),
      sizes(29900, 29900),
      sizes(29900),
    ].map(priceLine),
  ).toEqual([
    "₹40 / piece",
    "₹80.50 / kg",
    "2 sizes, from ₹90",
    "2 sizes, ₹299",
    "1 size, ₹299",
  ]);
});

it("is out of stock as a whole or when every size is", () => {
  const sizes = (...stock: boolean[]) =>
    product({
      variant_mode: "size",
      size_variant: stock.map((in_stock) => ({ selling_price: 1, in_stock })),
    });
  expect(
    [
      product({}),
      product({ in_stock: false }),
      sizes(true, false),
      sizes(false, false),
    ].map(isOutOfStock),
  ).toEqual([false, true, false, true]);
});
