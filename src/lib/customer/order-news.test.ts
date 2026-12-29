import { expect, it, vi } from "vitest";
import { announceNews, newsIn, type LastChange } from "./order-news";

vi.mock("@/lib/supabase/client", () => ({ getSupabase: vi.fn() }));

const change = (more: Partial<LastChange> = {}): LastChange => ({
  id: "e1",
  order_id: "o1",
  from_status: "new",
  to_status: "accepted",
  by_customer: false,
  cancelled_by: null,
  reason: null,
  grand_total: 23000,
  shop_name: "Fresh Basket",
  ...more,
});
const ids = (changes: LastChange[], known: string[] = []) =>
  newsIn(changes, known).map(({ id }) => id);

it("tells a change once", () => {
  expect(ids([change()])).toEqual(["e1"]);
  expect(ids([change()], ["e1"])).toEqual([]);
});

it("says nothing about what the customer did", () => {
  const own = { by_customer: true };
  expect(
    ids([change({ from_status: null, to_status: "new", ...own })]),
  ).toEqual([]);
  // Confirmed what the shop had changed.
  expect(ids([change({ from_status: "awaiting_customer", ...own })])).toEqual(
    [],
  );
  expect(
    ids([change({ to_status: "cancelled", cancelled_by: "customer", ...own })]),
  ).toEqual([]);
  // The owner of a shop who ordered there, and accepted it.
  expect(ids([change(own)])).toEqual([]);
});

it("tells about a pickup, but not when the customer marked it", () => {
  const pickedUp = { from_status: "ready_for_pickup", to_status: "picked_up" };
  const titles = (more: Partial<LastChange>) =>
    newsIn([change(more)], []).map(({ title }) => title);
  expect(titles({ to_status: "ready_for_pickup" })).toEqual([
    "Ready for pickup",
  ]);
  expect(titles(pickedUp as Partial<LastChange>)).toEqual(["Picked up"]);
  expect(
    titles({ ...pickedUp, by_customer: true } as Partial<LastChange>),
  ).toEqual([]);
});

it("tells when nobody answered in time", () => {
  const [news] = newsIn(
    [change({ to_status: "cancelled", cancelled_by: "system" })],
    [],
  );
  expect(news.title).toBe("Your order from Fresh Basket was cancelled");
});

it("opens the order, or all of them when there is news about more", () => {
  const second = change({
    id: "e2",
    order_id: "o2",
    to_status: "out_for_delivery",
    shop_name: "Seafood wale",
  });
  expect(announceNews(newsIn([change()], []))).toEqual({
    title: "Order accepted",
    text: "Fresh Basket accepted it. Total ₹230.",
    button: "View order",
    href: "/orders/o1",
  });
  expect(announceNews(newsIn([change(), second], []))).toEqual({
    title: "2 of your orders changed",
    text: "Fresh Basket: Accepted\nSeafood wale: On its way",
    button: "My orders",
    href: "/orders",
  });
});
