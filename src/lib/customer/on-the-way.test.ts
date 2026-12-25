import { expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/client", () => ({ getSupabase: vi.fn() }));

import { onTheWay, orderFrom } from "./on-the-way";

const shop = "7f3c1c1e-6d0b-4b7e-9a53-2f1f6a0b9c11";

it("takes the order along to the next page", () => {
  const next = new URL(onTheWay("/login", shop), "https://app.example");
  expect(next.pathname).toBe("/login");
  expect(orderFrom(next.search)).toBe(shop);
});

it("is the same page without an order", () => {
  expect(onTheWay("/address/new", null)).toBe("/address/new");
  expect(orderFrom("")).toBeNull();
});

it("only takes the id of a shop, so a link can't lead anywhere else", () => {
  expect(orderFrom("?order=//evil.example")).toBeNull();
  expect(orderFrom(`?order=${shop}/../../admin`)).toBeNull();
});
