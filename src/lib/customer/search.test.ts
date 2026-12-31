import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/client", () => ({ getSupabase: vi.fn() }));

import { getSupabase } from "@/lib/supabase/client";
import type { NearbyShop } from "./nearby-shops";
import { findShopsWith, searchProducts, searchShops } from "./search";

type Node = {
  id: string;
  parent_id: string | null;
  name: string;
  node_type: "category" | "product";
  is_hidden: boolean;
  product_details: { brand: string } | null;
};

const category = (
  name: string,
  parent_id: string | null = null,
  is_hidden = false,
): Node => ({
  id: name,
  parent_id,
  name,
  node_type: "category",
  is_hidden,
  product_details: null,
});
const product = (
  name: string,
  parent_id: string | null = null,
  { brand = "", is_hidden = false } = {},
): Node => ({
  id: name,
  parent_id,
  name,
  node_type: "product",
  is_hidden,
  product_details: brand ? { brand } : null,
});

/** What the API has. Every test uses shops of its own, because their names are kept. */
let catalogues: Record<string, Node[]>;
/** The requests to it: for one page of names, or for the details of the products found. */
let requests: { page?: string; ids?: string[] }[];
let isOffline: boolean;

beforeEach(() => {
  catalogues = {};
  requests = [];
  isOffline = false;
  vi.mocked(getSupabase).mockImplementation(() => {
    const asked: Record<string, unknown[]> = {};
    const answer = () => {
      if (isOffline) throw new TypeError("Failed to fetch");
      const nodes = catalogues[asked.shop_id[0] as string];
      const ids = asked.id?.[0];
      if (Array.isArray(ids)) {
        requests.push({ ids });
        const kind = asked.node_type?.[0] ?? null;
        return nodes.filter(
          ({ id, node_type }) =>
            ids.includes(id) && (kind === null || node_type === kind),
        );
      }
      const after = (ids as string | undefined) ?? "";
      requests.push({ page: after });
      return nodes
        .filter(({ id }) => id > after)
        .sort((a, b) => (a.id < b.id ? -1 : 1))
        .slice(0, asked.limit[0] as number);
    };
    const request: object = new Proxy(
      {},
      {
        get:
          (_, method: string) =>
          (...values: unknown[]) => {
            if (method === "throwOnError") {
              return Promise.resolve().then(() => ({ data: answer() }));
            }
            if (method === "limit") asked.limit = values;
            if (["eq", "gt", "in"].includes(method)) {
              asked[values[0] as string] = values.slice(1);
            }
            return request;
          },
      },
    );
    return request as ReturnType<typeof getSupabase>;
  });
});

afterEach(() => {
  vi.useRealTimers();
});

/** The names that a search in a shop shows, and whether they are only similar. */
async function searchIn(shopId: string, text: string) {
  const { products, onlySimilar } = await searchProducts(shopId, text);
  return { names: products.map(({ name }) => name), onlySimilar };
}
const asTyped = (...names: string[]) => ({ names, onlySimilar: false });
const similar = (...names: string[]) => ({ names, onlySimilar: true });

it("finds every word in the name, the brand or a category at any level", async () => {
  catalogues.a = [
    category("Fruits & Vegetables"),
    category("Leafy", "Fruits & Vegetables"),
    category("Dairy"),
    product("Spinach", "Leafy"),
    product("Butter 100 g", "Dairy", { brand: "Amul" }),
    product("Toned milk", "Dairy"),
    product("Eggs"),
  ];
  expect(await searchIn("a", "SPIN")).toEqual(asTyped("Spinach"));
  expect(await searchIn("a", "  butter   amul ")).toEqual(
    asTyped("Butter 100 g"),
  );
  expect(await searchIn("a", "leafy vegetables")).toEqual(asTyped("Spinach"));
  expect(await searchIn("a", "Fruits & Vegetables")).toEqual(
    asTyped("Spinach"),
  );
  expect(await searchIn("a", "dairy")).toEqual(
    asTyped("Butter 100 g", "Toned milk"),
  );
  // One letter is in nearly every category, so it has to be in the name or the brand.
  expect(await searchIn("a", "d")).toEqual(asTyped("Toned milk"));
  expect(await searchIn("a", "a")).toEqual(asTyped("Spinach", "Butter 100 g"));
});

it("takes special characters as typed", async () => {
  const names = ["50% cocoa", "500 g salt", "a_b", "axb", "5* rice", "c\\d"];
  catalogues.b = [...names, 'Soap (3), "big"'].map((name) => product(name));
  expect(await searchIn("b", "50%")).toEqual(asTyped("50% cocoa"));
  expect(await searchIn("b", "a_b")).toEqual(asTyped("a_b"));
  expect(await searchIn("b", "5*")).toEqual(asTyped("5* rice"));
  expect(await searchIn("b", "c\\d")).toEqual(asTyped("c\\d"));
  expect(await searchIn("b", '(3), "big')).toEqual(asTyped('Soap (3), "big"'));
  expect(await searchIn("b", "&")).toEqual(similar());
});

it("shows what has the words in its own name first, and at most 200", async () => {
  const others = Array.from({ length: 250 }, (_, index) => `Atta ${index}`);
  catalogues.c = [
    category("Rice"),
    ...others.map((name) => product(name, "Rice")),
    product("Rice flour", "Rice"),
    product("brown rice"),
  ];
  const { names } = await searchIn("c", "RICE");
  expect(names.slice(0, 3)).toEqual(["brown rice", "Rice flour", "Atta 0"]);
  expect(names).toHaveLength(200);
  // The address of one request with all of them would be too long.
  const parts = requests.flatMap(({ ids }) => ids?.length ?? []);
  expect(parts).toEqual([100, 100]);
});

it("does not find what is hidden, also for the shop's own staff", async () => {
  catalogues.d = [
    category("Sweets"),
    category("Old", "Sweets", true),
    category("Festival", "Old"),
    product("Laddu", "Festival"),
    product("Barfi", "Sweets", { is_hidden: true }),
    product("Jalebi", "Sweets"),
  ];
  expect(await searchIn("d", "sweets")).toEqual(asTyped("Jalebi"));
  expect(await searchIn("d", "laddu")).toEqual(similar());
  expect(await searchIn("d", "barfi")).toEqual(similar());
  const shop = { id: "d", name: "Mithai", category: "Bakery" } as NearbyShop;
  expect((await searchShops([shop], "festival")).found.size).toBe(0);
});

it("leaves out what was deleted, hidden or made a category a moment ago", async () => {
  catalogues.e = [
    product("Brown bread"),
    product("Rye bread"),
    product("White bread"),
  ];
  await searchIn("e", "bread");
  catalogues.e = [category("Rye bread"), product("White bread")];
  expect(await searchIn("e", "bread")).toEqual(asTyped("White bread"));
});

it("shows similar products when nothing fits: by name, brand or category", async () => {
  catalogues.f = [
    category("Vegetables"),
    product("Tomatoes", "Vegetables"),
    product("Butter"),
    product("Butter 100 g", null, { brand: "Amul" }),
    ...Array.from({ length: 60 }, (_, index) => product(`Rice ${index}`)),
  ];
  expect(await searchIn("f", "tamatos")).toEqual(similar("Tomatoes"));
  expect(await searchIn("f", "vegitables")).toEqual(similar("Tomatoes"));
  expect(await searchIn("f", "amool buter")).toEqual(similar("Butter 100 g"));
  expect(await searchIn("f", "petrol")).toEqual(similar());
  // These are less likely to be the right ones, so there are not many of them.
  expect((await searchIn("f", "ryce")).names).toHaveLength(50);
});

it("loads the names of a big shop in parts, and keeps them for a minute", async () => {
  vi.useFakeTimers();
  catalogues.g = Array.from({ length: 1001 }, (_, index) =>
    product(`Rice ${index}`),
  );
  const pages = () => requests.filter(({ page }) => page !== undefined).length;
  await searchIn("g", "rice 999");
  expect(pages()).toBe(2);
  expect(await searchIn("g", "rice 1000")).toEqual(asTyped("Rice 1000"));
  expect(pages()).toBe(2);

  catalogues.g.push(product("Tomatoes"));
  vi.advanceTimersByTime(60 * 1000);
  expect(await searchIn("g", "tomatoes")).toEqual(asTyped("Tomatoes"));
  expect(pages()).toBe(4);
});

it("asks for the names again when that failed", async () => {
  catalogues.h = [product("Tomatoes")];
  isOffline = true;
  await expect(searchIn("h", "tomatoes")).rejects.toThrow("Failed to fetch");
  isOffline = false;
  expect(await searchIn("h", "tomatoes")).toEqual(asTyped("Tomatoes"));
});

const shops = [
  { id: "basket", name: "Fresh Basket", category: "Grocery" },
  { id: "corner", name: "Style Corner", category: "Clothing" },
] as NearbyShop[];
async function searchHome(text: string) {
  catalogues.basket = [
    category("Vegetables"),
    category("Snacks"),
    product("Tomatoes", "Vegetables"),
    product("Potatoes", "Vegetables"),
    product("Tomato ketchup"),
  ];
  catalogues.corner = [product("Cotton shirt", null, { brand: "Kapas" })];
  const { found, onlySimilar } = await searchShops(shops, text);
  return { shops: [...found], onlySimilar };
}

it("finds shops by name, by kind and by what they sell", async () => {
  const found = async (text: string) => {
    const search = await searchHome(text);
    expect(search.onlySimilar).toBe(false);
    return search.shops;
  };
  expect(await found("basket fresh")).toEqual([["basket", undefined]]);
  expect(await found("cloth")).toEqual([["corner", undefined]]);
  expect(await found("shirt")).toEqual([["corner", "Cotton shirt"]]);
  expect(await found("kapas")).toEqual([["corner", "Cotton shirt"]]);
  expect(await found("vegetables")).toEqual([["basket", "Vegetables"]]);
  // By its name and by what it sells.
  expect(await found("s")).toEqual([
    ["basket", "Potatoes"],
    ["corner", "Cotton shirt"],
  ]);
});

it("finds the shops that sell something in a category", async () => {
  catalogues.deep = [
    // More than the API gives at once.
    ...Array.from({ length: 1000 }, (_, index) => category(`Aisle ${index}`)),
    category("Dairy"),
    category("Milk", "Dairy"),
    product("Toned milk", "Milk"),
  ];
  catalogues.empty = [
    category("Meat"),
    category("Chicken", "Meat"),
    product("Eggs"),
  ];
  // The shop's own staff can read what it hides.
  catalogues.hiding = [
    category("Dairy"),
    product("Curd", "Dairy", { is_hidden: true }),
    category("Bakery", null, true),
    product("Bread", "Bakery"),
    product("Dairy whitener"),
  ];
  const find = async (name: string, ...find_words: string[]) => [
    ...(await findShopsWith(Object.keys(catalogues), { name, find_words })),
  ];
  expect(await find("Dairy")).toEqual(["deep"]);
  expect(await find("Breakfast", "milk", "bread")).toEqual(["deep"]);
  expect(await find("Meat")).toEqual([]);
  expect(await find("Bakery")).toEqual([]);
});

it("shows similar shops when nothing fits", async () => {
  const found = async (text: string) => {
    const search = await searchHome(text);
    expect(search.onlySimilar).toBe(true);
    return search.shops;
  };
  expect(await found("fresh baskit")).toEqual([["basket", undefined]]);
  expect(await found("grocry")).toEqual([["basket", undefined]]);
  expect(await found("vegitables")).toEqual([["basket", "Vegetables"]]);
  expect(await found("tamatoes shrit")).toEqual([
    ["basket", "Tomatoes"],
    ["corner", "Cotton shirt"],
  ]);
  expect(await found("petrol")).toEqual([]);
  // Nothing is in it, so nobody sells it.
  expect(await found("snacks")).toEqual([]);
});
