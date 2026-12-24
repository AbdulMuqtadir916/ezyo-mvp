import { expect, it } from "vitest";
import type { ProductDetails, Size } from "@/lib/shop/catalogue";
import { cardPrice, countText } from "./price";

const eggs: ProductDetails = {
  brand: null,
  unit: "dozen",
  variant_mode: "none",
  mrp: null,
  selling_price: 9000,
  in_stock: true,
  size_variant: [],
  weight_config: null,
};
const size = (selling_price: number) =>
  ({ selling_price, mrp: 99900, in_stock: true }) as Size;

it("shows the MRP and the percents off only when the MRP is higher", () => {
  expect(cardPrice(eggs)).toMatchObject({ mrp: null, percentOff: 0 });
  expect(cardPrice({ ...eggs, mrp: 9000 }).mrp).toBeNull();
  expect(cardPrice({ ...eggs, mrp: 10000 })).toMatchObject({
    mrp: 10000,
    percentOff: 10,
  });
});

it("never rounds a discount up", () => {
  expect(cardPrice({ ...eggs, selling_price: 6670, mrp: 10000 })).toMatchObject(
    { percentOff: 33 },
  );
});

it("starts from the cheapest size", () => {
  const oil = { ...eggs, variant_mode: "size" as const, selling_price: null };
  expect(
    cardPrice({ ...oil, size_variant: [size(30000), size(16000)] }),
  ).toMatchObject({ unit: "2 sizes", price: 16000, isFrom: true });
  expect(cardPrice({ ...oil, size_variant: [size(16000)] })).toMatchObject({
    unit: "1 size",
    isFrom: false,
  });
});

it("shows the price of the chosen size with its own MRP", () => {
  const large = { selling_price: 44900, mrp: 54900, in_stock: true } as Size;
  const shirt = {
    ...eggs,
    unit: "piece",
    variant_mode: "size" as const,
    size_variant: [size(39900), large],
  };
  expect(cardPrice(shirt, large)).toEqual({
    unit: "piece",
    price: 44900,
    isFrom: false,
    mrp: 54900,
    percentOff: 18,
  });
});

it.each([
  [1, "piece", "1 piece"],
  [2, "pair", "2 × pair"],
  [1, "500 ml pack", "1 × 500 ml pack"],
])("writes %i of %s as %s", (count, unit, text) => {
  expect(countText(count, unit)).toBe(text);
});

it("shows the price of one kg for a weighed product", () => {
  const weight_config = {
    unit: "kg" as const,
    price_per_unit: 4000,
    min_qty: 0.5,
    max_qty: 5,
    step: 0.25,
  };
  expect(
    cardPrice({ ...eggs, variant_mode: "weight", weight_config }),
  ).toMatchObject({ unit: "per kg", price: 4000, isFrom: false });
});
