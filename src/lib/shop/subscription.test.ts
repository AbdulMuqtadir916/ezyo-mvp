import { expect, it } from "vitest";
import { standingOf, type Subscription } from "./subscription";

const TODAY = "2026-12-31";
const CHECKING = "Ezyo is checking your payment.";

const subscription = (
  status: Subscription["status"],
  paid_until: string | null,
): Subscription => ({
  status,
  paid_until,
  monthly_amount: 49900,
  owner_marked_paid_at:
    status === "payment_sent" ? "2026-12-30T10:00:00+05:30" : null,
});

it.each([
  // Calm: more than five days to go, or paid already
  [
    "active",
    "2027-01-06",
    "Paid until 6 Jan 2027",
    "You will see a reminder 5 days before it ends.",
  ],
  ["payment_sent", "2027-01-05", "Paid until 5 Jan 2027", CHECKING],
  ["payment_sent", "2026-12-31", "Paid until 31 Dec 2026", CHECKING],
] as const)("%s until %s needs nothing: %s", (status, until, title, text) => {
  expect(standingOf(subscription(status, until), TODAY)).toEqual({
    title,
    text,
    isDue: false,
    isHidden: false,
  });
});

it.each([
  ["active", "2027-01-05", "Your subscription ends on 5 Jan 2027"],
  ["active", "2027-01-02", "Your subscription ends on 2 Jan 2027"],
  ["active", "2027-01-01", "Your subscription ends tomorrow"],
  ["active", "2026-12-31", "Your subscription ends today"],
] as const)("%s until %s: %s", (status, until, title) => {
  expect(standingOf(subscription(status, until), TODAY)).toEqual({
    title,
    text: "Pay Ezyo for the next month.",
    isDue: true,
    isHidden: false,
  });
});

it("says until when customers still see a shop", () => {
  // The job that changes the status runs once a day, so both can be there.
  for (const status of ["active", "lapsed"] as const) {
    for (const until of ["2026-12-30", "2026-12-28"]) {
      expect(standingOf(subscription(status, until), TODAY)).toMatchObject({
        isDue: true,
        isHidden: false,
      });
    }
  }
  expect(standingOf(subscription("lapsed", "2026-12-30"), TODAY)).toMatchObject(
    {
      title: "Your subscription ended on 30 Dec 2026",
      text: "Pay by 2 Jan 2027, or customers can't see your shop any more.",
    },
  );
  expect(standingOf(subscription("payment_sent", "2026-12-28"), TODAY)).toEqual(
    {
      title: "Your subscription ended on 28 Dec 2026",
      text: `${CHECKING} Without it, customers can't see your shop after 31 Dec 2026.`,
      isDue: false,
      isHidden: false,
    },
  );
});

it("says why customers don't see a shop", () => {
  expect(standingOf(subscription("lapsed", "2026-12-27"), TODAY)).toEqual({
    title: "Customers can't see your shop",
    text: "Your subscription ended on 27 Dec 2026. Pay Ezyo to show it again.",
    isDue: true,
    isHidden: true,
  });
  expect(standingOf(subscription("payment_sent", "2026-12-27"), TODAY)).toEqual(
    {
      title: "Customers can't see your shop",
      text: CHECKING,
      isDue: false,
      isHidden: true,
    },
  );
});

it("tells a new shop how to start", () => {
  const title = "Customers can't see your shop yet";
  expect(standingOf(subscription("lapsed", null), TODAY)).toEqual({
    title,
    text: "Pay for the first month to start.",
    isDue: true,
    isHidden: true,
  });
  expect(standingOf(subscription("payment_sent", null), TODAY)).toMatchObject({
    title,
    text: CHECKING,
    isDue: false,
  });
  expect(standingOf(null, TODAY)).toMatchObject({
    title,
    text: "Ask Ezyo to start your subscription.",
    isHidden: true,
  });
});
