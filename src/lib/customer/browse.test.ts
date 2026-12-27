import { afterEach, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/client", () => ({ getSupabase: vi.fn() }));

import type { Category, ProductDetails } from "@/lib/shop/catalogue";
import { getSupabase } from "@/lib/supabase/client";
import type { NearbyShop } from "./nearby-shops";
import {
  inTreeOrder,
  isId,
  pickAlike,
  pickRecent,
  searchProducts,
  searchShops,
  toFilters,
  withRecent,
  type ShopItem,
} from "./browse";

afterEach(() => {
  vi.useRealTimers();
});

/** What was called to make a request, such as ["eq", "shop_id", "a"]. */
type Call = [method: string, ...values: unknown[]];

/** Answers every request to the API by what was called for it. */
function mockApi(answer: (calls: Call[]) => unknown[]) {
  vi.mocked(getSupabase).mockImplementation(() => {
    const calls: Call[] = [];
    const request: object = new Proxy(
      {},
      {
        get:
          (_, method: string) =>
          (...values: unknown[]) => {
            if (method === "throwOnError") {
              return Promise.resolve().then(() => ({ data: answer(calls) }));
            }
            calls.push([method, ...values]);
            return request;
          },
      },
    );
    return request as ReturnType<typeof getSupabase>;
  });
}

/** The first of these calls with this method, and with this first value if there is one. */
const asks = (calls: Call[], method: string, first?: unknown, skip = 0) =>
  calls.filter(
    ([name, value]) =>
      name === method && (first === undefined || value === first),
  )[skip];

const category = (
  id: string,
  parent_id: string | null,
  name: string,
  child_kind: Category["child_kind"] = "products",
): Category => ({ id, parent_id, name, child_kind, depth: 1 });

it("looks for every word on its own, in the name or the brand", () => {
  expect(toFilters("  basmati  rice ")).toEqual([
    {
      brand: "brand0",
      pattern: "%basmati%",
      either: 'name.ilike."%basmati%",brand0.not.is.null',
    },
    {
      brand: "brand1",
      pattern: "%rice%",
      either: 'name.ilike."%rice%",brand1.not.is.null',
    },
  ]);
  expect(toFilters("  ")).toEqual([]);
});

it("finds what is in a category with the word, at any level", () => {
  const categories = [
    category("fresh", null, "Fruits & Vegetables", "categories"),
    category("leafy", "fresh", "Leafy"),
    category("roots", "fresh", "Roots", "empty"),
    category("dairy", null, "Dairy"),
  ];
  const idsFor = (word: string) =>
    toFilters(word, categories).map(
      ({ either }) => /parent_id\.in\.\((.*)\)/.exec(either)?.[1],
    );
  expect(idsFor("vegetables")).toEqual(["leafy"]);
  expect(idsFor("LEAFY dairy")).toEqual(["leafy", "dairy"]);
  expect(idsFor("da*ry")).toEqual(["dairy", "dairy"]);
  expect(idsFor("bread")).toEqual([undefined]);
  // One letter fits nearly everything, unless it is part of a longer search.
  expect(idsFor("a")).toEqual([undefined]);
  expect(idsFor("a &")).toEqual([undefined, undefined]);
  expect(idsFor("Fruits & Vegetables")).toEqual(["leafy", "leafy", "leafy"]);
});

it("takes special characters as typed", () => {
  const patterns = toFilters('50% a_b c\\d 2*3 a,b)"c');
  expect(patterns.map(({ pattern }) => pattern)).toEqual([
    "%50\\%%",
    "%a\\_b%",
    "%c\\\\d%",
    // The API would read a star as "anything".
    "%2%",
    "%3%",
    '%a,b)"c%',
  ]);
  // Inside the quotes of "either", a quote and a backslash need one more backslash.
  expect(patterns[0].either).toContain('name.ilike."%50\\\\%%"');
  expect(patterns[5].either).toContain('name.ilike."%a,b)\\"c%"');
});

it("shows what has the words in its own name first, also when the rest is cut off", async () => {
  const item = (name: string) => ({ id: name, name, details: null });
  const named = ["Brown rice", "Rice flour"].map(item);
  // In a category with the word, sorted by name. "Rice flour" comes too late for this list.
  const all = Array.from({ length: 199 }, (_, index) => item(`Atta ${index}`));
  all.push(item("Brown rice"));

  mockApi((calls) => (asks(calls, "ilike", "name") ? named : all));
  const { products, onlySimilar } = await searchProducts("shop", " RICE", []);
  const found = products.map(({ name }) => name);
  expect(found.slice(0, 3)).toEqual(["Brown rice", "Rice flour", "Atta 0"]);
  expect(found).toHaveLength(200);
  expect(onlySimilar).toBe(false);
});

const node = (
  shop_id: string,
  name: string,
  { parent_id = null as string | null, brand = null as string | null } = {},
) => ({ id: name, shop_id, parent_id, name, product_details: { brand } });

/** An API where nothing fits as typed. It has these names, and the details of all of them. */
function mockNames(...nodes: { id: string; shop_id: string }[]) {
  const answers = vi.fn((calls: Call[]) => {
    const [, from, to] = asks(calls, "range") ?? [];
    const [, , shopId] = asks(calls, "eq", "shop_id") ?? [];
    if (from !== undefined) {
      return nodes
        .filter(({ shop_id }) => shop_id === shopId)
        .slice(Number(from), Number(to) + 1);
    }
    const [, , ids] = asks(calls, "in", "id") ?? [];
    return nodes.filter(({ id }) =>
      (ids as string[] | undefined)?.includes(id),
    );
  });
  mockApi(answers);
  return {
    /** How often names were asked for. */
    loads: () =>
      answers.mock.calls.filter(([calls]) => asks(calls, "range")).length,
  };
}

const typedIn = async (
  shopId: string,
  text: string,
  categories = [vegetables],
) => {
  const { products, onlySimilar } = await searchProducts(
    shopId,
    text,
    categories,
  );
  expect(onlySimilar).toBe(true);
  return products.map(({ name }) => name);
};
const vegetables = category("vegetables", null, "Vegetables");

it("shows similar products when nothing fits: by name, brand or category", async () => {
  mockNames(
    node("a", "Butter"),
    node("a", "Butter 100 g", { brand: "Amul" }),
    node("a", "Tomatoes", { parent_id: "vegetables" }),
    // A category has no details. It is no product.
    { ...node("a", "Vegetables"), product_details: null } as never,
  );
  expect(await typedIn("a", "tamatos")).toEqual(["Tomatoes"]);
  expect(await typedIn("a", "amool buter")).toEqual(["Butter 100 g"]);
  expect(await typedIn("a", "vegitables")).toEqual(["Tomatoes"]);
  expect(await typedIn("a", "petrol")).toEqual([]);
});

it("loads the names of a big shop in parts, and keeps them for five minutes", async () => {
  vi.useFakeTimers();
  const many = Array.from({ length: 1000 }, (_, index) =>
    node("big", `Rice ${index}`),
  );
  const api = mockNames(...many, node("big", "Tomatoes"));
  expect(await typedIn("big", "tamatos")).toEqual(["Tomatoes"]);
  expect(api.loads()).toBe(2);
  // Similar things are less likely to be the right ones, so there are not many of them.
  expect(await typedIn("big", "ryce")).toHaveLength(50);
  expect(api.loads()).toBe(2);
  vi.advanceTimersByTime(5 * 60 * 1000);
  await typedIn("big", "ryce");
  expect(api.loads()).toBe(4);
});

it("asks for the names again when that failed", async () => {
  mockApi((calls) => {
    if (asks(calls, "range")) throw new TypeError("Failed to fetch");
    return [];
  });
  await expect(searchProducts("later", "tamatos", [])).rejects.toThrow(
    "Failed to fetch",
  );
  mockNames(node("later", "Tomatoes"));
  expect(await typedIn("later", "tamatos")).toEqual(["Tomatoes"]);
});

const shops = [
  { id: "basket", name: "Fresh Basket", category: "Grocery" },
  { id: "corner", name: "Style Corner", category: "Clothing" },
] as NearbyShop[];

it("finds shops by name, by kind and by what they sell", async () => {
  mockApi((calls) =>
    String(asks(calls, "or", undefined, 1)).includes("%shirt%")
      ? [{ shop_id: "corner", name: "T-shirt" }]
      : [],
  );
  const found = async (text: string) => {
    const search = await searchShops(shops, text);
    expect(search.onlySimilar).toBe(false);
    return [...search.found];
  };
  expect(await found("Basket fresh")).toEqual([["basket", undefined]]);
  expect(await found("cloth")).toEqual([["corner", undefined]]);
  expect(await found("shirt")).toEqual([["corner", "T-shirt"]]);
});

it("shows similar shops when nothing fits", async () => {
  mockNames(
    node("basket", "Tomatoes"),
    node("basket", "Tomato ketchup"),
    node("corner", "Cotton shirt"),
  );
  const found = async (text: string) => {
    const search = await searchShops(shops, text);
    expect(search.onlySimilar).toBe(true);
    return [...search.found];
  };
  expect(await found("fresh baskit")).toEqual([["basket", undefined]]);
  expect(await found("grocry")).toEqual([["basket", undefined]]);
  expect(await found("tamatoes")).toEqual([["basket", "Tomatoes"]]);
  expect(await found("tamatoes shirrt")).toEqual([
    ["basket", "Tomatoes"],
    ["corner", "Cotton shirt"],
  ]);
  expect(await found("petrol")).toEqual([]);
});

it("knows an id from other text", () => {
  expect(isId("3f0c1a52-7b1e-4c1e-9d59-0a1b2c3d4e5f")).toBe(true);
  expect(isId("fresh-basket")).toBe(false);
});

const product = (id: string, changes: Partial<ProductDetails> = {}) =>
  ({
    id,
    product_details: {
      variant_mode: "none",
      in_stock: true,
      size_variant: [],
      ...changes,
    },
  }) as unknown as ShopItem;
const sizes = (...inStock: boolean[]) =>
  ({
    variant_mode: "size",
    size_variant: inStock.map((in_stock) => ({ in_stock })),
  }) as Partial<ProductDetails>;
const order = (...items: (ShopItem | null)[]) => ({
  order_item: items.map((catalog_node) => ({ catalog_node })),
});
const idsOf = (items: ShopItem[]) => items.map((item) => item.id);

it("lists a product once, where its latest order puts it", () => {
  const recent = pickRecent([
    order(product("milk"), product("eggs")),
    order(product("rice"), product("milk")),
  ]);
  expect(idsOf(recent)).toEqual(["milk", "eggs", "rice"]);
});

it("leaves out what cannot be ordered now", () => {
  const deletedOrHidden = null;
  const nowACategory = { id: "dairy", product_details: null } as ShopItem;
  const recent = pickRecent([
    order(
      deletedOrHidden,
      nowACategory,
      product("out of stock", { in_stock: false }),
      product("no size left", sizes(false, false)),
      product("one size left", sizes(false, true)),
    ),
  ]);
  expect(idsOf(recent)).toEqual(["one size left"]);
});

it("stops after ten products, and counts only those it shows", () => {
  const many = Array.from({ length: 12 }, (_, index) => product(`p${index}`));
  const recent = pickRecent([
    order(product("out of stock", { in_stock: false }), ...many),
  ]);
  expect(idsOf(recent)).toEqual(idsOf(many.slice(0, 10)));
});

const after = <T>(ms: number, value: T) =>
  new Promise<T>((resolve) => setTimeout(resolve, ms, value));
const never = new Promise<never>(() => {});
const items = [product("milk")];
const recent = [product("eggs")];

it("waits a second longer than the items for what was ordered before", async () => {
  vi.useFakeTimers();
  const inTime = withRecent(after(3000, items), after(3999, recent));
  const tooLate = withRecent(after(3000, items), after(4001, recent));
  await vi.runAllTimersAsync();
  expect(await inTime).toEqual({ items, recent });
  expect(await tooLate).toEqual({ items, recent: [] });
});

it("opens without what was ordered before when that hangs or fails", async () => {
  vi.useFakeTimers();
  const opened = vi.fn();
  void withRecent(Promise.resolve(items), never).then(opened);
  await vi.advanceTimersByTimeAsync(999);
  expect(opened).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(opened).toHaveBeenCalledWith({ items, recent: [] });

  const noConnection = Promise.reject(new TypeError("Failed to fetch"));
  expect(await withRecent(Promise.resolve(items), noConnection)).toEqual({
    items,
    recent: [],
  });
});

it("says at once that the items failed, also while the rest hangs", async () => {
  const failed = Promise.reject(new Error("no items"));
  await expect(withRecent(failed, never)).rejects.toThrow("no items");
});

it("goes through the catalogue category by category", () => {
  const categories = [
    { id: "staples", parent_id: null },
    { id: "rice", parent_id: "staples" },
    { id: "fresh", parent_id: null },
    { id: "dal", parent_id: "staples" },
  ];
  const products = ["fresh", "gone", "dal", "rice", "rice"].map(
    (parent_id, index) => ({ parent_id, index }),
  );
  expect(
    inTreeOrder(products, categories).map((product) => product.index),
  ).toEqual([3, 4, 2, 0, 1]);
});

it("suggests what can be ordered from the same category, but not the product itself", () => {
  const level = [
    product("this"),
    { ...product("category"), product_details: null },
    product("out", { in_stock: false }),
    ...Array.from({ length: 9 }, (_, index) => product(`p${index}`)),
  ];
  expect(pickAlike(level, "this").map(({ id }) => id)).toEqual([
    "p0",
    "p1",
    "p2",
    "p3",
    "p4",
    "p5",
    "p6",
    "p7",
  ]);
});
