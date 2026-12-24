import { expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/client", () => ({ getSupabase: vi.fn() }));

import { formatTime, whyEnded } from "./orders";

it("shows times in India, wherever the phone thinks it is", () => {
  expect(formatTime("2026-12-24T14:05:00Z")).toBe("7:35 pm");
});

it("says why an order ended", () => {
  const order = {
    status: "cancelled" as const,
    reject_reason: null,
    cancel_reason: null,
    cancelled_by: "system" as const,
    confirm_deadline: null,
    shop: { name: "Fresh Basket" },
  };
  expect(whyEnded(order)).toBe("Fresh Basket did not answer in time.");
  expect(whyEnded({ ...order, confirm_deadline: "2026-12-24" })).toBe(
    "You did not confirm the changes in time.",
  );
  expect(whyEnded({ ...order, cancelled_by: "customer" })).toBe(
    "You cancelled this order.",
  );
  expect(
    whyEnded({ ...order, cancelled_by: "staff", cancel_reason: "Too busy" }),
  ).toBe("Fresh Basket cancelled it: Too busy");
  expect(
    whyEnded({ ...order, status: "rejected", reject_reason: "Out of stock" }),
  ).toBe("Fresh Basket could not take it: Out of stock");
  expect(whyEnded({ ...order, status: "delivered" })).toBeNull();
});
