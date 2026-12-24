import { expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/client", () => ({ getSupabase: vi.fn() }));

import { inTreeOrder, isId, toPatterns } from "./browse";

it("looks for every word on its own", () => {
  expect(toPatterns("  basmati  rice ")).toEqual(["%basmati%", "%rice%"]);
  expect(toPatterns("  ")).toEqual([]);
});

it("takes special characters as typed", () => {
  expect(toPatterns("50% a_b c\\d 2*3")).toEqual([
    "%50\\%%",
    "%a\\_b%",
    "%c\\\\d%",
    "%2_3%",
  ]);
});

it("knows an id from other text", () => {
  expect(isId("3f0c1a52-7b1e-4c1e-9d59-0a1b2c3d4e5f")).toBe(true);
  expect(isId("fresh-basket")).toBe(false);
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
