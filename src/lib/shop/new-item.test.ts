import { describe, expect, it } from "vitest";
import {
  checkDraft,
  emptyDraft,
  emptyRow,
  weightChoices,
  type Draft,
} from "./new-item";

const check = (draft: Partial<Draft>, photos = 1) =>
  checkDraft({ ...emptyDraft, name: "Shirt", ...draft }, photos);

describe("a category", () => {
  it("needs only a name", () => {
    expect(
      check({ isCategory: true, name: " Fruit ", unit: "" }, 0).item,
    ).toEqual({
      type: "category",
      name: "Fruit",
    });
    expect(check({ isCategory: true, name: " " }, 0).problems).toEqual({
      name: "Enter a name.",
    });
  });
});

describe("a product with one price", () => {
  it("is saved in paise", () => {
    expect(
      check({ brand: " Amul ", price: "299.50", mrp: "350", inStock: false })
        .item,
    ).toEqual({
      type: "product",
      name: "Shirt",
      brand: "Amul",
      in_stock: false,
      prices: { unit: "piece", selling_price: 29950, mrp: 35000 },
    });
  });

  it("can go without an MRP, but not without a photo, unit or price", () => {
    expect(check({ price: "40" }).item).toMatchObject({
      prices: { mrp: null },
    });
    expect(Object.keys(check({ unit: " " }, 0).problems ?? {})).toEqual([
      "photos",
      "unit",
      "price",
    ]);
  });

  it("refuses a price it cannot read, or one above the MRP", () => {
    expect(check({ price: "12.345" }).problems).toEqual({
      price: "Enter an amount such as 299 or 299.50.",
    });
    expect(check({ price: "400", mrp: "350" }).problems).toEqual({
      price: "The price can't be higher than the MRP.",
    });
  });
});

describe("a product in sizes", () => {
  const sizes = (draft: Partial<Draft>) =>
    check({
      mode: "size",
      sizeListId: "letters",
      ticked: ["M", "XL"],
      ...draft,
    });

  it("uses the same price for all, unless a size has its own", () => {
    const rows = { XL: { ...emptyRow, price: "349", inStock: false } };
    expect(sizes({ price: "299", mrp: "399", rows }).item).toMatchObject({
      prices: {
        unit: "piece",
        size_template_id: "letters",
        sizes: [
          { label: "M", selling_price: 29900, mrp: 39900, in_stock: true },
          { label: "XL", selling_price: 34900, mrp: 39900, in_stock: false },
        ],
      },
    });
  });

  it("asks for the price in the place where it is missing", () => {
    const rows = { M: { ...emptyRow, price: "299" } };
    expect(sizes({ rows }).problems).toEqual({ price: "Enter the price." });
    expect(sizes({ samePrice: false, price: "500", rows }).problems).toEqual({
      "price XL": "Enter the price.",
    });
    expect(
      sizes({ rows: { ...rows, XL: { ...emptyRow, price: "349" } } }).problems,
    ).toBeUndefined();
  });

  it("compares each size with its own MRP", () => {
    const rows = { XL: { ...emptyRow, price: "450" } };
    expect(sizes({ price: "299", mrp: "399", rows }).problems).toEqual({
      "price XL": "The price can't be higher than the MRP.",
    });
  });

  it("needs a list and at least one size", () => {
    expect(sizes({ sizeListId: null, ticked: [] }).problems).toEqual({
      sizeList: "Pick a type of size.",
    });
    expect(sizes({ ticked: [], price: "1" }).problems).toEqual({
      ticked: "Tick at least one size.",
    });
  });
});

describe("a product by weight", () => {
  const weight = (draft: Partial<Draft>) =>
    check({
      mode: "weight",
      unit: "",
      price: "80",
      min: "0.5",
      max: "5",
      ...draft,
    });

  it("keeps the amounts exact", () => {
    expect(
      weight({ min: "0.1", step: "0.1", mrp: "not used" }).item,
    ).toMatchObject({
      prices: {
        weight: {
          unit: "kg",
          price_per_unit: 8000,
          min_qty: 0.1,
          max_qty: 5,
          step: 0.1,
        },
      },
    });
  });

  it("refuses amounts that make no sense", () => {
    expect(weight({ max: "0.25" }).problems).toEqual({
      max: "This can't be less than the smallest amount.",
    });
    expect(Object.keys(weight({ min: "", step: "0" }).problems ?? {})).toEqual([
      "min",
      "step",
    ]);
  });

  it.each([
    [{ min: "0.5", max: "5", step: "0.25" }, "0.5, 0.75, 1 … 5 kg"],
    [{ min: "0.1", max: "0.4", step: "0.1" }, "0.1, 0.2, 0.3, 0.4 kg"],
    [{ min: "1", max: "2.5", step: "1" }, "1, 2 kg"],
    [{ min: "2", max: "2", step: "1" }, "2 kg"],
    [{ min: "", max: "5", step: "1" }, null],
    [{ min: "3", max: "2", step: "1" }, null],
  ])("shows what customers can pick for %j", (amounts, choices) => {
    expect(weightChoices({ ...emptyDraft, ...amounts })).toBe(choices);
  });
});
