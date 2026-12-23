import { createClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  checkDraft,
  emptyDraft,
  emptyRow,
  newItemSaver,
  weightChoices,
  type Draft,
  type NewItem,
} from "./new-item";

/** Keeps the first version of an item, like the real add_product. */
const server = {
  saved: undefined as Record<string, unknown> | undefined,
  trouble: undefined as
    "request lost" | "answer lost" | "cannot look" | undefined,
};
const supabase = createClient("http://supabase.test", "key", {
  accessToken: async () => null,
  global: {
    fetch: async (url, init) => {
      if (init?.method !== "POST") {
        return server.trouble === "cannot look"
          ? Response.json({ message: "Down" }, { status: 500 })
          : Response.json(server.saved ? [server.saved] : []);
      }
      expect(String(url)).toContain("/rpc/add_product");
      if (server.trouble !== "request lost") {
        const { new_id: id, ...details } = JSON.parse(String(init.body));
        server.saved ??= { id, ...details };
      }
      if (server.trouble) throw new TypeError("Failed to fetch");
      return Response.json(server.saved);
    },
  },
});
vi.mock("@/lib/supabase/client", () => ({ getSupabase: () => supabase }));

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

  it("refuses a price it cannot read", () => {
    expect(check({ price: "12.345" }).problems).toEqual({
      price: "Enter an amount such as 299 or 299.50.",
    });
  });

  it("takes any price, also one above the MRP", () => {
    expect(check({ price: "400", mrp: "350" }).item).toMatchObject({
      prices: { selling_price: 40000, mrp: 35000 },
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

  it("takes any name for a size, also one that every object has", () => {
    const ticked = ["constructor", "__proto__"];
    expect(sizes({ ticked, price: "299" }).item).toMatchObject({
      prices: {
        sizes: ticked.map((label) => ({ label, selling_price: 29900 })),
      },
    });
  });

  it("takes any price for a size, also one above the MRP", () => {
    const rows = { XL: { ...emptyRow, price: "450" } };
    expect(sizes({ price: "299", mrp: "399", rows }).item).toMatchObject({
      prices: {
        sizes: [
          { label: "M", selling_price: 29900, mrp: 39900 },
          { label: "XL", selling_price: 45000, mrp: 39900 },
        ],
      },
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

describe("saving again after no answer", () => {
  const scarf = (price: string) =>
    check({ name: "Scarf", price }).item as NewItem;
  let save: ReturnType<typeof newItemSaver>;

  beforeEach(async () => {
    server.saved = undefined;
    save = newItemSaver({ shopId: "shop", parentId: null, newId: "scarf" });
  });

  async function tryWith(trouble: typeof server.trouble, item: NewItem) {
    server.trouble = trouble;
    await expect(save(item, [])).rejects.toThrow();
    server.trouble = undefined;
  }

  it("says that a change came too late when the first try did arrive", async () => {
    await tryWith("answer lost", scarf("200"));
    expect(await save(scarf("250"), [])).toMatchObject({
      id: "scarf",
      name: "Scarf",
      changesLost: true,
    });
    expect(server.saved).toMatchObject({ selling_price: 20000 });
  });

  it("saves the change when the first try never arrived", async () => {
    await tryWith("request lost", scarf("200"));
    expect(await save(scarf("250"), [])).toMatchObject({ changesLost: false });
    expect(server.saved).toMatchObject({ selling_price: 25000 });
  });

  it("is an ordinary save when nothing changed", async () => {
    await tryWith("answer lost", scarf("200"));
    expect(await save(scarf("200"), [])).toMatchObject({ changesLost: false });
  });

  it("does not forget the first try when it could not look", async () => {
    await tryWith("answer lost", scarf("200"));
    await tryWith("cannot look", scarf("250"));
    expect(await save(scarf("250"), [])).toMatchObject({ changesLost: true });
  });
});
