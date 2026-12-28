import { expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/client", () => ({ getSupabase: vi.fn() }));

import type { OrderLine } from "@/lib/shop/orders";
import { upiNote } from "./upi-note";

const tomatoes = {
  ordered_weight: 1,
  actual_weight: null,
  removed_by_seller: false,
} as OrderLine;
const order = {
  status: "accepted" as const,
  grand_total: 13650,
  order_item: [{ ...tomatoes, actual_weight: 0.95 }],
  shop: { upi_id: "shop@bank" as string | null },
};

it("says how to pay the final total", () => {
  expect(upiNote(order)).toBe(
    "To pay, paste the UPI ID in your UPI app and enter ₹136.50.",
  );
  expect(upiNote({ ...order, shop: { upi_id: null } })).toBe(
    "To pay, scan the QR code with your UPI app and enter ₹136.50.",
  );
});

it.each(["new", "awaiting_customer"] as const)(
  "asks to wait while the order is %s",
  (status) => {
    expect(upiNote({ ...order, status })).toBe(
      "Wait with paying until the order is accepted.",
    );
  },
);

it("asks to wait until everything is weighed", () => {
  const note = upiNote({ ...order, order_item: [tomatoes] });
  expect(note).toContain("until the shop has weighed everything");
  expect(note).not.toContain("₹");
});
