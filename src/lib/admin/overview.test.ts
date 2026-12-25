import { expect, test, vi } from "vitest";
import {
  hasJobStopped,
  isLate,
  minutesWaiting,
  paymentsToConfirm,
  paymentState,
  waitText,
  type WaitingOrder,
} from "./overview";
import type { AdminShop } from "./shops";

const placed = Date.parse("2026-12-24T10:00:00Z");
const order: WaitingOrder = {
  id: "1",
  shop_id: "a",
  grand_total: 100,
  created_at: "2026-12-24T10:00:00Z",
  accept_deadline: "2026-12-24T10:15:00Z",
};
const after = (minutes: number) => placed + minutes * 60_000;

test("an order is late when it waits for more than 5 minutes", () => {
  expect(isLate(order, after(4.9))).toBe(false);
  expect(isLate(order, after(5))).toBe(false);
  expect(isLate(order, after(5.1))).toBe(true);
  expect(minutesWaiting(order, after(7.8))).toBe(7);
  // The clock of a phone can be a little behind.
  expect(minutesWaiting(order, after(-1))).toBe(0);
});

test("notices when late orders are no longer cancelled", () => {
  const stopped = (waiting: WaitingOrder[], minutes: number) =>
    hasJobStopped({ waiting, loadedAt: after(minutes) });
  expect(stopped([], 60)).toBe(false);
  expect(stopped([order], 17)).toBe(false);
  expect(stopped([order], 19)).toBe(true);
});

test("a phone without internet does not say that the job has stopped", () => {
  vi.useFakeTimers({ now: after(1) });
  const loaded = { waiting: [order], loadedAt: Date.now() };
  vi.setSystemTime(after(30));
  expect(hasJobStopped(loaded)).toBe(false);
  vi.useRealTimers();
});

const paid = (paid_until: string | null) =>
  paymentState(
    {
      status: "active",
      paid_until,
      monthly_amount: 49900,
      owner_marked_paid_at: null,
    },
    "2026-12-24",
  );

test("says how a shop stands", () => {
  expect(paymentState(null, "2026-12-24").isDue).toBe(true);
  expect(paid(null).text).toBe("Not paid yet, hidden");
  expect(paid("2026-12-30")).toEqual({
    text: "Paid until 30 Dec 2026",
    isDue: false,
  });
  expect(paid("2026-12-29").isDue).toBe(true);
  expect(paid("2026-12-21").text).toBe(
    "Ended 21 Dec 2026, hidden after 24 Dec 2026",
  );
  expect(paid("2026-12-20").text).toBe("Hidden, paid until 20 Dec 2026");
});

test("lists only payments that wait, the oldest first", () => {
  const shop = (id: string, status: string, at: string | null) =>
    ({ id, subscription: { status, owner_marked_paid_at: at } }) as AdminShop;
  expect(
    paymentsToConfirm([
      shop("new", "payment_sent", "2026-12-24T09:00:00Z"),
      shop("done", "active", "2026-12-01T09:00:00Z"),
      shop("old", "payment_sent", "2026-12-23T09:00:00Z"),
      { id: "none", subscription: null } as AdminShop,
    ]).map(({ id }) => id),
  ).toEqual(["old", "new"]);
});

test("says a long wait in hours or days", () => {
  expect([5, 119, 120, 2303, 2880].map(waitText)).toEqual([
    "5 min",
    "119 min",
    "2 h",
    "38 h",
    "2 days",
  ]);
});
