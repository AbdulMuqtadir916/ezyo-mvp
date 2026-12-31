import { expect, it } from "vitest";
import {
  amountOf,
  announce,
  formatDay,
  formatTime,
  isEstimate,
  timeLeft,
  toWeight,
  weightRange,
  whyEnded,
  withoutItems,
  withUnit,
  withWeights,
  type Order,
  type OrderLine,
} from "./orders";

const tomatoes: OrderLine = {
  id: "tomatoes",
  name_snapshot: "Tomatoes",
  quantity: null,
  ordered_weight: 0.75,
  actual_weight: null,
  unit_price: 4000,
  line_total: 3000,
  removed_by_seller: false,
  catalog_node: { product_details: { unit: "kg" } },
};
const eggs: OrderLine = {
  ...tomatoes,
  id: "eggs",
  name_snapshot: "Eggs",
  quantity: 2,
  ordered_weight: null,
  unit_price: 20000,
  line_total: 40000,
};
const noon = Date.parse("2026-12-23T12:00:00Z");
const order: Order = {
  id: "5bc7f7bf-0e0c-49b4-8407-1557ef3b0ebe",
  status: "new",
  fulfilment: "delivery",
  items_total: 43000,
  delivery_fee: 2000,
  grand_total: 45000,
  payment_method: "cash",
  payment_method_recorded: null,
  reject_reason: null,
  cancel_reason: null,
  cancelled_by: null,
  created_at: "2026-12-23T11:50:00Z",
  accept_deadline: "2026-12-23T12:05:00Z",
  confirm_deadline: null,
  delivery_address_snapshot: {
    address: "Test flat 1",
    landmark: null,
    lat: 17.36,
    lng: 78.47,
  },
  customer: { name: null, phone: "+16505550106" },
  order_item: [eggs, tomatoes],
  rider_booking: [],
};

it("counts the minutes until the order is cancelled by itself", () => {
  expect(timeLeft(order, noon)).toBe("5 min left");
  expect(timeLeft(order, noon + 31_000)).toBe("4 min left");
  expect(timeLeft(order, noon + 299_000)).toBe("1 min left");
  expect(timeLeft(order, noon + 300_000)).toBe("Time is up");
  expect(timeLeft(order, noon + 900_000)).toBe("Time is up");
});

it("starts at 15 minutes, also when the clock on the screen is some seconds behind", () => {
  const placed = Date.parse(order.created_at);
  expect(timeLeft(order, placed)).toBe("15 min left");
  expect(timeLeft(order, placed - 10_000)).toBe("15 min left");
});

it("counts the customer's time when the shop has answered", () => {
  const changed: Order = {
    ...order,
    status: "awaiting_customer",
    confirm_deadline: "2026-12-23T12:10:00Z",
  };
  expect(timeLeft(changed, noon)).toBe("10 min left");
  expect(timeLeft({ ...order, status: "accepted" }, noon)).toBeNull();
});

it("lets a weight go 10% up or down, in whole grams", () => {
  expect(weightRange(0.75)).toEqual({ min: 0.675, max: 0.825 });
  expect(weightRange(0.375)).toEqual({ min: 0.338, max: 0.412 });
  expect(weightRange(12)).toEqual({ min: 10.8, max: 13.2 });
});

it("reads the weight that someone typed", () => {
  expect(toWeight("0.82", 0.75)).toBe(0.82);
  expect(toWeight(" 0.675 ", 0.75)).toBe(0.675);
  expect(toWeight("0.825", 0.75)).toBe(0.825);
});

it.each(["", "0.674", "0.826", "0.7501", "0,8", "abc", "-0.75", "7.5e-1"])(
  'refuses "%s" for 0.75 kg',
  (text) => expect(toWeight(text, 0.75)).toBeNull(),
);

it("works out the total with new weights and the same delivery fee", () => {
  const weighed = withWeights(order, { tomatoes: 0.825 });
  expect(weighed.order_item).toEqual([
    eggs,
    { ...tomatoes, actual_weight: 0.825, line_total: 3300 },
  ]);
  expect(weighed.items_total).toBe(43300);
  expect(weighed.grand_total).toBe(45300);
});

it("calls the total an estimate until everything is weighed", () => {
  expect(isEstimate(order)).toBe(true);
  expect(isEstimate(withWeights(order, { tomatoes: 0.8 }))).toBe(false);
  expect(isEstimate({ ...order, order_item: [eggs] })).toBe(false);
  const removed = { ...tomatoes, removed_by_seller: true };
  expect(isEstimate({ ...order, order_item: [eggs, removed] })).toBe(false);
  // It left the shop without another weight, so it weighs what was ordered.
  expect(isEstimate({ ...order, status: "out_for_delivery" })).toBe(false);
});

it("leaves removed items out of the total, with the same delivery fee", () => {
  const changed = withoutItems(order, ["eggs"]);
  expect(changed.order_item).toEqual([
    { ...eggs, removed_by_seller: true },
    tomatoes,
  ]);
  expect(changed.items_total).toBe(3000);
  expect(changed.grand_total).toBe(5000);
  expect(withWeights(changed, { tomatoes: 0.8 }).grand_total).toBe(5200);
  expect(withoutItems(order, []).grand_total).toBe(45000);
});

it("says why an order ended", () => {
  expect(whyEnded(order)).toBeNull();
  expect(whyEnded({ ...order, reject_reason: "Too busy" })).toBe("Too busy");
  expect(
    whyEnded({
      ...order,
      cancelled_by: "system",
      cancel_reason: "No answer from the shop",
    }),
  ).toBe("No answer from the shop");
  expect(whyEnded({ ...order, cancelled_by: "customer" })).toBe(
    "By the customer",
  );
});

it("says how much of an item is in the order", () => {
  expect(amountOf(eggs)).toBe("× 2");
  expect(amountOf(tomatoes)).toBe("0.75 kg");
  expect(amountOf({ ...tomatoes, actual_weight: 0.8 })).toBe("0.8 kg");
});

it("leaves the unit out when the product is gone", () => {
  expect(withUnit(tomatoes, 0.75)).toBe("0.75 kg");
  expect(withUnit({ ...tomatoes, catalog_node: null }, 0.75)).toBe("0.75");
});

it("shows times in India, wherever the phone thinks it is", () => {
  const at = "2026-12-24T19:05:00Z";
  expect(formatTime(at)).toBe("12:35 am");
  expect(formatDay(at)).toBe("25 Dec, 12:35 am");
  // The day changes at midnight in India, not in London.
  const now = (time: string) => Date.parse(`2026-12-${time}:00+05:30`);
  expect(formatDay(at, now("25T23:59"))).toBe("Today, 12:35 am");
  expect(formatDay(at, now("26T00:00"))).toBe("Yesterday, 12:35 am");
  expect(formatDay(at, now("27T00:00"))).toBe("25 Dec, 12:35 am");
});

it("tells the shop about new orders", () => {
  const first = { ...order, order_item: [{ id: "eggs" }] };
  expect(announce([first], noon)).toEqual({
    title: "New order",
    text: "₹450, 1 item",
    left: "5 min left to accept",
    button: "View order",
    href: `/shop?order=${order.id}`,
  });
  // The first one has the least time left.
  expect(announce([first, { ...first, id: "second" }], noon)).toEqual({
    title: "2 new orders",
    left: "5 min left to accept the first",
    button: "View orders",
    href: "/shop",
  });
  expect(announce([first], noon + 5 * 60_000).left).toBe("Time is up");
});
