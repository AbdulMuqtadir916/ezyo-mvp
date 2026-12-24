import { expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/client", () => ({ getSupabase: vi.fn() }));

import { whyBlocked, type Quote } from "./quote";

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
