import { createClient } from "@supabase/supabase-js";
import { expect, it, vi } from "vitest";
import type { SizeList } from "./catalogue";
import { checkSizeList, saveSizeList, toSizes } from "./size-list";

const sent: { url: URL; prefer: string | null; body: unknown }[] = [];
const supabase = createClient("http://supabase.test", "key", {
  accessToken: async () => null,
  global: {
    fetch: async (url, init) => {
      sent.push({
        url: new URL(String(url)),
        prefer: new Headers(init?.headers).get("Prefer"),
        body: JSON.parse(String(init?.body)),
      });
      return new Response(null, { status: 201 });
    },
  },
});
vi.mock("@/lib/supabase/client", () => ({ getSupabase: () => supabase }));

const packs: SizeList = {
  id: "packs",
  name: "Packs",
  values: ["500g", "1kg"],
  owner_shop_id: null,
  linked_shop_category_ids: [],
};

it("reads the sizes in the order they are typed, each of them once", () => {
  expect(toSizes(" 2.4,2.2 ,, Extra   large, 2.4, EXTRA LARGE,")).toEqual([
    "2.4",
    "2.2",
    "Extra large",
  ]);
  expect(toSizes("S\u060c M")).toEqual(["S", "M"]);
  expect(toSizes(" , ")).toEqual([]);
});

it("needs a new name and at least one size", () => {
  expect(checkSizeList("Bangles", ["2.2"], [packs])).toEqual({});
  expect(checkSizeList(" ", [], [packs])).toEqual({
    name: "Enter a name.",
    sizes: "Enter at least one size.",
  });
  expect(checkSizeList("packs ", ["2.2"], [packs]).name).toBe(
    "There is a type of size with this name already.",
  );
});

it("notices sizes without a comma between them", () => {
  const sizes = toSizes("S, Small Medium Large XL");
  expect(checkSizeList("Shirts", sizes, []).sizes).toBe(
    '"Small Medium Large X…" is too long for one size. Is a comma missing?',
  );
  expect(checkSizeList("Shirts", ["Extra extra large"], [])).toEqual({});
});

it("saves the list for the shop, and changes it on a second try", async () => {
  const list = await saveSizeList("shop", "bangles", " Glass  bangles ", [
    "2.2",
  ]);
  expect(list).toEqual({
    id: "bangles",
    name: "Glass bangles",
    values: ["2.2"],
    owner_shop_id: "shop",
    linked_shop_category_ids: [],
  });
  expect(sent).toHaveLength(1);
  expect(sent[0].url.pathname).toBe("/rest/v1/size_template");
  expect(sent[0].prefer).toContain("resolution=merge-duplicates");
  expect(sent[0].body).toEqual(list);
});
