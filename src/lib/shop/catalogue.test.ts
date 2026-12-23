import { describe, expect, it } from "vitest";
import {
  isOutOfStock,
  pathTo,
  priceLine,
  whyNotChange,
  whyNotHere,
  type Category,
  type ProductDetails,
  type Size,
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

const size = (selling_price: number, in_stock = true): Size => ({
  id: "s1",
  size_template_id: "letters",
  label: "M",
  mrp: selling_price,
  selling_price,
  in_stock,
  image_url: null,
});

const product = (rest: Partial<ProductDetails>): ProductDetails => ({
  brand: null,
  unit: "piece",
  variant_mode: "none",
  mrp: null,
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

describe("whyNotChange", () => {
  const level = [
    category("fruit", null, { child_kind: "products" }),
    category("clothes", null, { child_kind: "categories" }),
    category("shirts", "clothes"),
    category("deep", "clothes", { depth: 5, child_kind: "products" }),
  ];
  const change = (id: string, parent_id: string | null, alone: boolean) =>
    whyNotChange(level, { id, parent_id }, alone);

  it("allows a change at the top level, and for the only item of a category", () => {
    expect(change("soap", null, false)).toEqual({});
    expect(change("apple", "fruit", true)).toEqual({});
    expect(change("shirts", "clothes", true)).toEqual({});
  });

  it("keeps an item the same kind as the others around it (R2)", () => {
    expect(Object.keys(change("apple", "fruit", false))).toEqual(["category"]);
    expect(Object.keys(change("shirts", "clothes", false))).toEqual([
      "product",
    ]);
  });

  it("keeps a category that still holds items (R6), and stops at five levels (R3)", () => {
    expect(change("fruit", null, false)).toEqual({
      product: "Empty this category first.",
    });
    expect(change("apple", "deep", true)).toEqual({
      category: "Maximum depth reached.",
    });
  });
});

it("shows the price in one line", () => {
  const sizes = (...prices: number[]) =>
    product({
      variant_mode: "size",
      selling_price: null,
      size_variant: prices.map((price) => size(price)),
    });
  expect(
    [
      product({}),
      product({
        unit: "kg",
        variant_mode: "weight",
        selling_price: null,
        weight_config: {
          unit: "kg",
          price_per_unit: 8050,
          min_qty: 0.5,
          max_qty: 5,
          step: 0.25,
        },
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
      size_variant: stock.map((in_stock) => size(100, in_stock)),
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
