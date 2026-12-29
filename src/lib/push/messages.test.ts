import { expect, test } from "vitest";
import { alertsFor, customerText, shopText, type PushEvent } from "./messages";

const event = (change: Partial<PushEvent>): PushEvent => ({
  order_id: "o1",
  from_status: "new",
  to_status: "accepted",
  cancelled_by: null,
  by_customer: false,
  reason: null,
  grand_total: 23000,
  shop_name: "Fresh Basket",
  customer_tokens: ["customer"],
  shop_tokens: ["owner", "staff"],
  ...change,
});
const titles = (change: Partial<PushEvent>) => ({
  customer: customerText(event(change))?.title,
  shop: shopText(event(change))?.title,
});

test("the shop hears about a new order, and the customer has just placed it", () => {
  expect(titles({ from_status: null, to_status: "new" })).toEqual({
    shop: "New order",
  });
});

test("the customer hears about every step of the shop", () => {
  const steps = [
    "accepted",
    "awaiting_customer",
    "preparing",
    "out_for_delivery",
    "delivered",
    "ready_for_pickup",
    "picked_up",
    "rejected",
  ] as const;
  for (const to_status of steps) {
    const { customer, shop } = titles({ to_status });
    expect(customer, to_status).toBeTruthy();
    expect(shop, to_status).toBeUndefined();
  }
});

test("the shop hears that a changed order is confirmed", () => {
  expect(
    titles({ from_status: "awaiting_customer", to_status: "accepted" }),
  ).toEqual({ shop: "The customer confirmed" });
});

test("a cancelled order tells the side that did not do it, or both", () => {
  const to_status = "cancelled";
  expect(titles({ to_status, cancelled_by: "customer" })).toEqual({
    shop: "The customer cancelled",
  });
  expect(titles({ to_status, cancelled_by: "staff" })).toEqual({
    customer: "Fresh Basket cancelled your order",
  });
  expect(titles({ to_status, cancelled_by: "system" })).toEqual({
    customer: "Your order from Fresh Basket was cancelled",
    shop: "Order cancelled",
  });
});

test("the shop hears it when the customer marks a pickup", () => {
  expect(titles({ to_status: "picked_up", by_customer: true })).toEqual({
    shop: "Picked up",
  });
});

test("the open app has a pop-up for a new order, and for a customer's change", () => {
  const popUps = (change: Partial<PushEvent>) =>
    alertsFor("e1", event(change)).map(({ popUp }) => popUp);
  expect(popUps({ from_status: null, to_status: "new" })).toEqual(["yes"]);
  expect(popUps({ to_status: "cancelled", cancelled_by: "system" })).toEqual([
    "e1",
    undefined,
  ]);
});

test("each side opens its own page, and a side without phones is left out", () => {
  const cancelled = event({ to_status: "cancelled", cancelled_by: "system" });
  expect(
    alertsFor("e1", cancelled).map(({ url, tokens }) => [url, tokens]),
  ).toEqual([
    ["/orders/o1", ["customer"]],
    ["/shop?order=o1", ["owner", "staff"]],
  ]);
  expect(alertsFor("e1", { ...cancelled, shop_tokens: [] })).toHaveLength(1);
});
