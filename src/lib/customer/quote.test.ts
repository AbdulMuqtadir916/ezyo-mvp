import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/client", () => ({ getSupabase: vi.fn() }));

import type { CartLine } from "./cart";
import {
  whyBlocked,
  withoutRemoved,
  type Quote,
  type QuoteLine,
} from "./quote";

const quote: Quote = {
  shop_name: "Fresh Basket",
  lines: [],
  items_total: 7050,
  delivery_fee: 2000,
  grand_total: 9050,
  min_order_value: 10000,
  free_delivery_above: null,
  accepted_payment_methods: ["cash"],
  upi_id: null,
  upi_qr_url: null,
  blocked_by: "minimum",
};

it("says how much is missing, not counting the delivery fee", () => {
  expect(whyBlocked(quote, "Home")).toBe(
    "The minimum order is ₹100. Add ₹29.50 more.",
  );
});

it("names the address the shop cannot deliver to", () => {
  expect(whyBlocked({ ...quote, blocked_by: "address" }, "Work")).toBe(
    "Fresh Basket can't deliver to Work right now.",
  );
});

it("says nothing when the cart can be ordered", () => {
  expect(whyBlocked({ ...quote, blocked_by: null }, "Home")).toBeNull();
});

describe("withoutRemoved", () => {
  const inCart = (productId: string, sizeId: string | null): CartLine => ({
    productId,
    sizeId,
    mode: sizeId ? "size" : "none",
    amount: 1,
  });
  const quoted = (
    product_id: string,
    size_id: string | null,
    problem: QuoteLine["problem"] = null,
  ) => ({ product_id, size_id, problem }) as QuoteLine;
  const mixed: Quote = {
    ...quote,
    blocked_by: "items",
    lines: [
      quoted("shirt", "S", "out_of_stock"),
      quoted("shirt", "M"),
      quoted("milk", null, "gone"),
    ],
  };

  it("asks to remove items as long as one of them can't be ordered", () => {
    const after = withoutRemoved(mixed, [
      inCart("shirt", "M"),
      inCart("milk", null),
    ]);
    expect(after.lines).toEqual([mixed.lines[1], mixed.lines[2]]);
    expect(after.blocked_by).toBe("items");
  });

  it("stops asking when the last of them is gone", () => {
    const after = withoutRemoved(mixed, [inCart("shirt", "M")]);
    expect(after.lines).toEqual([mixed.lines[1]]);
    expect(after.blocked_by).toBeNull();
  });

  it("keeps every other reason until the next answer", () => {
    const closed: Quote = { ...mixed, blocked_by: "closed" };
    expect(withoutRemoved(closed, [inCart("shirt", "M")]).blocked_by).toBe(
      "closed",
    );
  });
});
