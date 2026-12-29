import { expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/client", () => ({ getSupabase: vi.fn() }));

import type { OrderLine, OrderStatus } from "@/lib/shop/orders";
import { upiStep } from "./upi-step";

const line: OrderLine = {
  id: "1",
  name_snapshot: "Mutton",
  quantity: 1,
  ordered_weight: null,
  actual_weight: null,
  unit_price: 100,
  line_total: 100,
  removed_by_seller: false,
  catalog_node: null,
};
const stepOf = (status: OrderStatus, lines = [line]) =>
  upiStep({ status, payment_method: "upi", order_item: lines });

it("lets the customer pay once the shop has accepted, until the order ends", () => {
  expect(stepOf("new")).toBe("wait");
  expect(stepOf("awaiting_customer")).toBe("wait");
  expect(stepOf("accepted")).toBe("pay");
  expect(stepOf("out_for_delivery")).toBe("pay");
  expect(stepOf("ready_for_pickup")).toBe("pay");
  expect(stepOf("delivered")).toBeNull();
  expect(stepOf("picked_up")).toBeNull();
  expect(stepOf("rejected")).toBeNull();
  expect(stepOf("cancelled")).toBeNull();
});

it("waits for the scale", () => {
  const weighed = { ...line, quantity: null, ordered_weight: 1 };
  expect(stepOf("accepted", [weighed])).toBe("wait");
  expect(stepOf("accepted", [{ ...weighed, actual_weight: 1.05 }])).toBe("pay");
});

it("has nothing to pay with UPI for a cash order", () => {
  expect(
    upiStep({ status: "accepted", payment_method: "cash", order_item: [line] }),
  ).toBeNull();
});
