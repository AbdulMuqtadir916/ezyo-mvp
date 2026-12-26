import { expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/client", () => ({ getSupabase: vi.fn() }));

import { paymentText, whyEnded } from "./orders";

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

it("says when a pickup is paid", () => {
  const pickup = {
    status: "ready_for_pickup" as const,
    fulfilment: "pickup" as const,
    payment_method: "cash" as const,
    payment_method_recorded: null,
  };
  expect(paymentText(pickup)).toBe("Pay with Cash when you collect it");
  expect(
    paymentText({
      ...pickup,
      status: "picked_up",
      payment_method_recorded: "upi",
    }),
  ).toBe("Paid with UPI");
});
