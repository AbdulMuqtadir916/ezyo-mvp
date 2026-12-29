import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/client", () => ({ getSupabase: vi.fn() }));
vi.mock("@/lib/firebase/client", () => ({ getFirebaseAuth: vi.fn() }));

import { describeRider, feeForRider, leftToPay, type Rider } from "./rider";

const rider: Rider = { status: "picked_up", paid: 14000, fee: null };
const paidAtDoor = { paid: 12000, fee: 8400 };
const order = {
  status: "out_for_delivery" as const,
  grand_total: 14000,
  shop: { name: "Fresh Basket" },
};
const say = (more: Partial<Rider>) => {
  const told = describeRider({ ...order, rider: { ...rider, ...more } });
  return told && [told.title, told.text].join(". ").trim();
};

describe("the rider in words", () => {
  it("says where the rider is", () => {
    expect(say({ status: "rider_found" })).toMatch(/on the way to Fresh Bas/);
    expect(say({ status: "at_shop" })).toMatch(/^The rider is at Fresh Basket/);
    expect(say({})).toMatch(/^The rider is on the way to you/);
    expect(say({ status: "returning" })).toMatch(/goes back to Fresh Basket/);
    expect(say({ status: "returned" })).toMatch(/is back at Fresh Basket/);
  });

  it("names the money that the customer pays the rider, and no other", () => {
    expect(say({})).not.toMatch(/₹/);
    expect(say(paidAtDoor)).toMatch(/Pay the rider ₹84 at the door\.$/);
    expect(say({ ...paidAtDoor, status: "returning" })).not.toMatch(/₹/);
  });

  it("promises no rider before there is one", () => {
    expect(say({ status: "searching" })).toBeNull();
    expect(say({ ...paidAtDoor, status: "searching" })).toMatch(
      /^Fresh Basket is looking for a rider\. Pay the rider ₹84/,
    );
  });

  it("is over with the ride, and with the order", () => {
    for (const status of ["delivered", "cancelled", "no_rider"] as const) {
      expect(say({ status })).toBeNull();
    }
    expect(describeRider({ ...order, status: "delivered", rider })).toBeNull();
    expect(describeRider({ ...order, rider: null })).toBeNull();
  });
});

it("knows what is left to pay the shop", () => {
  expect(leftToPay({ ...order, rider: null })).toBe(14000);
  expect(leftToPay({ ...order, rider })).toBe(0);
  // The rider whom the customer would have paid did not come, so the fee is back on.
  const cancelled: Rider = { ...rider, ...paidAtDoor, status: "cancelled" };
  expect(leftToPay({ ...order, rider: cancelled })).toBe(2000);
  expect(leftToPay({ grand_total: 12000, rider })).toBe(0);
});

it("counts the rider's money only when a rider brings the order", () => {
  expect(feeForRider(null)).toBeNull();
  expect(feeForRider(rider)).toBeNull();
  expect(feeForRider({ ...rider, ...paidAtDoor })).toBe(8400);
  expect(feeForRider({ ...rider, ...paidAtDoor, status: "delivered" })).toBe(
    8400,
  );
  expect(
    feeForRider({ ...rider, ...paidAtDoor, status: "cancelled" }),
  ).toBeNull();
});
