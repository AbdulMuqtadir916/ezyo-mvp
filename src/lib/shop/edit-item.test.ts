import { createClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Item, ProductDetails, Size } from "./catalogue";
import { saveEdit, toForm } from "./edit-item";
import { checkDraft, type NewItem } from "./new-item";
import { savedPhoto } from "./photos";

/** Everything that was sent, as "path: body". */
const sent: [string, unknown][] = [];
const supabase = createClient("http://supabase.test", "key", {
  accessToken: async () => null,
  global: {
    fetch: async (url, init) => {
      const { pathname } = new URL(String(url));
      const isText = typeof init?.body === "string";
      sent.push([pathname, isText ? JSON.parse(init.body as string) : "file"]);
      return Response.json({ Id: "1", Key: pathname });
    },
  },
});
vi.mock("@/lib/supabase/client", () => ({ getSupabase: () => supabase }));

const product = (rest: Partial<ProductDetails>): Item => ({
  id: "i1",
  parent_id: null,
  name: "Shirt",
  image_urls: ["shop/front.jpg", "shop/back.jpg"],
  is_hidden: false,
  product_details: {
    brand: null,
    unit: "piece",
    variant_mode: "none",
    mrp: null,
    selling_price: null,
    in_stock: true,
    size_variant: [],
    weight_config: null,
    ...rest,
  },
});
const size = (label: string, rest: Partial<Size>): Size => ({
  id: label,
  size_template_id: "letters",
  label,
  mrp: 39900,
  selling_price: 29900,
  in_stock: true,
  image_url: null,
  ...rest,
});

/** Opens the item in the form and saves it without touching anything. */
function saveUntouched(item: Item) {
  const { draft, photos } = toForm(item);
  return checkDraft(draft, photos.length).item;
}

describe("saving an item without changing anything", () => {
  it("keeps a category", () => {
    const category = { ...product({}), product_details: null };
    expect(saveUntouched(category)).toEqual({
      type: "category",
      name: "Shirt",
    });
  });

  it("keeps a product with one price", () => {
    const item = product({
      brand: "Amul",
      unit: "pack",
      selling_price: 129950,
      mrp: 150000,
      in_stock: false,
    });
    expect(saveUntouched(item)).toEqual({
      type: "product",
      name: "Shirt",
      brand: "Amul",
      in_stock: false,
      prices: { unit: "pack", selling_price: 129950, mrp: 150000 },
    });
  });

  it("keeps the price, stock and photo of every size", () => {
    const photo = "shop/large.jpg";
    const item = product({
      variant_mode: "size",
      size_variant: [
        size("M", {}),
        size("L", { selling_price: 34900, in_stock: false, image_url: photo }),
      ],
    });
    expect(toForm(item).draft.samePrice).toBe(false);
    expect(saveUntouched(item)).toMatchObject({
      prices: {
        unit: "piece",
        size_template_id: "letters",
        sizes: [
          { label: "M", selling_price: 29900, mrp: 39900, in_stock: true },
          {
            label: "L",
            selling_price: 34900,
            mrp: 39900,
            in_stock: false,
            photo: { path: photo },
          },
        ],
      },
    });
  });

  it("keeps a product by weight", () => {
    const weight = {
      unit: "litre" as const,
      price_per_unit: 8050,
      min_qty: 0.5,
      max_qty: 10,
      step: 0.125,
    };
    const item = product({
      unit: "litre",
      variant_mode: "weight",
      weight_config: weight,
    });
    expect(saveUntouched(item)).toMatchObject({ prices: { weight } });
  });
});

it("shows one price for sizes that all cost the same", () => {
  const item = product({
    variant_mode: "size",
    size_variant: [size("M", { mrp: 29900 }), size("L", { mrp: 29900 })],
  });
  const { draft } = toForm(item);
  // The MRP of a size without one is its price. It should follow a new price.
  expect(draft).toMatchObject({ samePrice: true, price: "299", mrp: "" });

  const cheaper = checkDraft({ ...draft, price: "249" }, 1).item;
  expect(cheaper).toMatchObject({
    prices: {
      sizes: [
        { label: "M", selling_price: 24900, mrp: null },
        { label: "L", selling_price: 24900, mrp: null },
      ],
    },
  });
});

describe("saveEdit", () => {
  beforeEach(() => void sent.splice(0));

  it("sends the whole product, without its stock, and uploads only new photos", async () => {
    const item = checkDraft(
      { ...toForm(product({ selling_price: 4000 })).draft, mrp: "45" },
      2,
    ).item as NewItem;
    const added = {
      id: "new",
      preview: "blob:new",
      small: Promise.resolve(new Blob(["photo"])),
    };
    await saveEdit("shop", "i1", item, [savedPhoto("shop/back.jpg"), added]);

    expect(sent).toEqual([
      ["/storage/v1/object/catalogue-images/shop/new.jpg", "file"],
      [
        "/rest/v1/rpc/edit_product",
        {
          node_id: "i1",
          name: "Shirt",
          brand: "",
          image_urls: ["shop/back.jpg", "shop/new.jpg"],
          unit: "piece",
          selling_price: 4000,
          mrp: 4500,
        },
      ],
    ]);
  });

  it("sends a category with its one photo", async () => {
    const item: NewItem = { type: "category", name: "Shirts" };
    await saveEdit("shop", "i1", item, [savedPhoto("shop/front.jpg")]);
    await saveEdit("shop", "i1", item, []);

    const path = "/rest/v1/rpc/edit_category";
    expect(sent).toEqual([
      [path, { node_id: "i1", name: "Shirts", image_url: "shop/front.jpg" }],
      [path, { node_id: "i1", name: "Shirts", image_url: null }],
    ]);
  });
});
