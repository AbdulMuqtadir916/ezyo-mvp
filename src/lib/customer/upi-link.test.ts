import { expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/client", () => ({ getSupabase: vi.fn() }));

import type { OrderLine, OrderStatus } from "@/lib/shop/orders";
import { payOptions, phoneOf, upiStep } from "./upi-link";

const payment = {
  upiId: "khan.mutton@ybl",
  shopName: "Khan & Sons; #1 Mutton",
  amount: 13650,
  note: "Ezyo order #A1B2C3",
};
const QUERY =
  "pa=khan.mutton@ybl&pn=Khan%20%26%20Sons%3B%20%231%20Mutton&am=136.50&cu=INR&tn=Ezyo%20order%20%23A1B2C3";

it("names the app in the link on Android, and leaves one choice to the phone", () => {
  expect(payOptions("android", payment).map(({ href }) => href)).toEqual([
    `intent://pay?${QUERY}#Intent;scheme=upi;package=com.phonepe.app;end`,
    `intent://pay?${QUERY}#Intent;scheme=upi;package=com.google.android.apps.nbu.paisa.user;end`,
    `intent://pay?${QUERY}#Intent;scheme=upi;package=net.one97.paytm;end`,
    `upi://pay?${QUERY}`,
  ]);
});

it("uses the own link of each app on an iPhone", () => {
  expect(payOptions("iphone", payment).map(({ href }) => href)).toEqual([
    `phonepe://pay?${QUERY}`,
    `gpay://upi/pay?${QUERY}`,
    `paytmmp://pay?${QUERY}`,
  ]);
});

it("always writes two decimals", () => {
  const [{ href }] = payOptions("iphone", { ...payment, amount: 100005 });
  expect(href).toContain("&am=1000.05&");
  const [whole] = payOptions("iphone", { ...payment, amount: 13600 });
  expect(whole.href).toContain("&am=136.00&");
});

it("tells phones from computers", () => {
  expect(phoneOf("Mozilla/5.0 (Linux; Android 16; Pixel 7)")).toBe("android");
  expect(phoneOf("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)")).toBe("iphone");
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)";
  expect(phoneOf(mac, 5)).toBe("iphone");
  expect(phoneOf(mac)).toBeNull();
});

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
  expect(stepOf("delivered")).toBeNull();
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
