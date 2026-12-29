import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { describeError } from "@/lib/supabase/describe-error";
import type { Order, OrderLine } from "./orders";

vi.mock("@/lib/supabase/client", () => ({ getSupabase: vi.fn() }));
vi.mock("@/lib/firebase/client", () => ({
  getFirebaseAuth: () => ({
    currentUser: { getIdToken: async () => "token" },
  }),
}));

import {
  bookRide,
  canCancel,
  describeRide,
  guessWeight,
  hasRider,
  isBack,
  isCancelling,
  loadRideOffers,
  rideOf,
  whyNoRider,
  type RiderBooking,
} from "./rides";

const NOW = Date.parse("2026-12-28T12:00:00Z");
const ride: RiderBooking = {
  status: "searching",
  partner_ref: "7",
  quoted_fee: 8400,
  fee: null,
  customer_pays: false,
  waived_fee: 0,
  paid: 14000,
  rider_name: null,
  rider_phone: null,
  tracking_url: null,
  search_deadline: "2026-12-28T12:09:30Z",
  cancel_asked_at: null,
  finished_at: null,
};
const ended = { finished_at: "2026-12-28T12:00:00Z" };
const cancelAsked = { cancel_asked_at: "2026-12-28T11:59:00Z" };

describe("the requests to our server", () => {
  const request = vi.fn();
  beforeEach(() => vi.stubGlobal("fetch", request));
  afterEach(() => {
    vi.unstubAllGlobals();
    request.mockReset();
  });

  it("ask for the prices as the person who is signed in", async () => {
    const offers = [{ partner: "borzo", fee: 8400 }];
    request.mockResolvedValue(Response.json({ offers }));
    expect(await loadRideOffers("order", 5)).toEqual(offers);
    const [path, { method, headers, body }] = request.mock.calls[0];
    expect([path, method, headers.Authorization]).toEqual([
      "/api/riders/price",
      "POST",
      "Bearer token",
    ]);
    expect(JSON.parse(body)).toEqual({ order_id: "order", weight_kg: 5 });
  });

  const offer = { partner: "borzo", fee: 8400 };

  it("book for the amounts on the screen", async () => {
    request.mockResolvedValue(new Response(null, { status: 204 }));
    await bookRide("order", 5, offer, 14000);
    const [path, { body }] = request.mock.calls[0];
    expect(path).toBe("/api/riders");
    expect(JSON.parse(body)).toEqual({
      order_id: "order",
      weight_kg: 5,
      partner: "borzo",
      fee: 8400,
      paid: 14000,
    });
  });

  it.each([
    [Response.json({ error: "Not there." }, { status: 422 }), "Not there."],
    [
      Response.json({ error: "Sign in again." }, { status: 401 }),
      "Sign in again.",
    ],
  ])("say why it did not work", async (answer, words) => {
    request.mockResolvedValue(answer);
    const error = await bookRide("order", 5, offer, 14000).catch(
      (reason) => reason,
    );
    expect(describeError(error)).toEqual({ message: words, unexpected: false });
  });

  it.each([
    new Response("<h1>Bad gateway</h1>", { status: 502 }),
    Response.json({ error: { deep: true } }, { status: 500 }),
  ])("report an answer without words", async (answer) => {
    request.mockResolvedValue(answer);
    const error = await loadRideOffers("order", 5).catch((reason) => reason);
    expect(describeError(error).unexpected).toBe(true);
  });
});

const line = (more: Partial<OrderLine>) =>
  ({
    ordered_weight: null,
    actual_weight: null,
    removed_by_seller: false,
    ...more,
  }) as OrderLine;

describe("the weight to start with", () => {
  it.each([
    ["nothing was weighed", [line({})], 5],
    ["it is little", [line({ actual_weight: 0.75 })], 5],
    [
      "it is more",
      [line({ actual_weight: 4.5 }), line({ actual_weight: 1.75 })],
      7,
    ],
    [
      "an item was taken out",
      [
        line({ actual_weight: 6 }),
        line({ actual_weight: 9, removed_by_seller: true }),
      ],
      6,
    ],
    ["it is too much for a rider", [line({ actual_weight: 45 })], 20],
  ])("when %s", (_, order_item, wanted) => {
    expect(guessWeight({ order_item })).toBe(wanted);
  });
});

describe("whether a rider can be booked", () => {
  const order = {
    status: "preparing",
    payment_method: "upi",
    order_item: [line({ ordered_weight: 1, actual_weight: 1.05 })],
  } satisfies Pick<Order, "status" | "payment_method" | "order_item">;

  it("needs a customer who pays by UPI, and the final total", () => {
    expect(whyNoRider(order)).toBeNull();
    expect(whyNoRider({ ...order, payment_method: "cash" })).toMatch(/in cash/);
    expect(
      whyNoRider({ ...order, order_item: [line({ ordered_weight: 1 })] }),
    ).toMatch(/weights first/);
  });
});

describe("the ride that an order shows", () => {
  const shows = (status: Order["status"], ...rides: Partial<RiderBooking>[]) =>
    rideOf({
      status,
      rider_booking: rides.map((one) => ({ ...ride, ...one })),
    });

  it("is there while it is open, and when it brought the goods away", () => {
    expect(shows("accepted")).toBeNull();
    expect(shows("preparing", {})).toEqual(ride);
    expect(
      shows("delivered", { status: "delivered", ...ended }),
    ).not.toBeNull();
    expect(shows("cancelled", { status: "returned", ...ended })).not.toBeNull();
    // Cancelled together with the order, but the partner does not know yet.
    expect(shows("cancelled", cancelAsked)).not.toBeNull();
  });

  it("is news without a rider only until the order leaves the shop", () => {
    for (const status of ["no_rider", "cancelled"] as const) {
      expect(shows("preparing", { status, ...ended })).not.toBeNull();
      expect(shows("out_for_delivery", { status, ...ended })).toBeNull();
      expect(shows("cancelled", { status, ...ended })).toBeNull();
    }
  });

  it("is no news when the shop has cancelled it", () => {
    const cancelled = { ...cancelAsked, ...ended };
    expect(
      shows("preparing", { status: "cancelled", ...cancelled }),
    ).toBeNull();
  });
});

it("can be cancelled until the rider has the goods", () => {
  const can = (more: Partial<RiderBooking>) => canCancel({ ...ride, ...more });
  for (const status of [
    "requested",
    "searching",
    "rider_found",
    "at_shop",
  ] as const) {
    expect(can({ status })).toBe(true);
    expect(can({ status, ...cancelAsked })).toBe(false);
    expect(isCancelling({ ...ride, status, ...cancelAsked })).toBe(true);
  }
  expect(can({ status: "picked_up" })).toBe(false);
  expect(can({ status: "returning" })).toBe(false);
  expect(can({ status: "no_rider", ...ended })).toBe(false);
  // The rider was faster.
  expect(isCancelling({ ...ride, status: "picked_up", ...cancelAsked })).toBe(
    false,
  );
  expect(hasRider(ride)).toBe(false);
  expect(hasRider({ ...ride, status: "at_shop" })).toBe(true);
});

describe("a ride in words", () => {
  const say = (more: Partial<RiderBooking>, now = NOW) => {
    const { title, text } = describeRide({ ...ride, ...more }, now);
    return `${title}. ${text}`;
  };

  it("says how long the search goes on", () => {
    // The phone is some seconds behind.
    const justBooked = { search_deadline: "2026-12-28T12:15:09Z" };
    expect(say(justBooked)).toMatch(/ next 15 min,/);
    expect(say({})).toMatch(/^Looking for a rider\. .* next 10 min,/);
    expect(say({}, NOW + 9 * 60_000)).toMatch(/ next 1 min,/);
    expect(say({}, NOW + 10 * 60_000)).toMatch(/We stop looking/);
  });

  it("names the money that the rider gets now", () => {
    expect(say({ status: "rider_found" })).toMatch(/₹84 in cash/);
    expect(say({ status: "at_shop", fee: 13400 })).toMatch(/₹134 in cash/);
    expect(say({ status: "delivered", fee: 13400, ...ended })).toMatch(/₹134/);
    expect(say({ status: "returned", fee: 16850, ...ended })).toMatch(
      /₹168\.50/,
    );
  });

  it("says what the shop can do with an order that came back, until it is over", () => {
    const back = { ...ride, status: "returned", ...ended } as const;
    expect(describeRide(back, NOW).text).toMatch(/cancel the order\./);
    expect(describeRide(back, NOW, true)).toEqual({
      title: "The rider brought the order back",
      text: "The rider cost ₹84 in all.",
    });
    const isBackWhen = (status: Order["status"], ...rides: RiderBooking[]) =>
      isBack({ status, rider_booking: rides });
    expect(isBackWhen("out_for_delivery", back)).toBe(true);
    expect(isBackWhen("cancelled", back)).toBe(false);
    expect(isBackWhen("out_for_delivery")).toBe(false);
    const returning = { ...back, status: "returning" } as const;
    expect(isBackWhen("out_for_delivery", returning, back)).toBe(false);
  });

  it("never asks the shop for money that the customer pays", () => {
    const door = { customer_pays: true, waived_fee: 2000 };
    const pays = /^[^₹]*The customer pays the rider ₹84 at the door\./;
    for (const status of ["rider_found", "at_shop", "picked_up"] as const) {
      expect(say({ status, ...door })).toMatch(pays);
    }
    const end = { ...door, ...ended };
    expect(say({ status: "delivered", ...end })).toMatch(/customer paid .*₹84/);
    expect(say({ status: "returned", ...end })).not.toMatch(/₹/);
    expect(say({ status: "no_rider", ...end })).toMatch(
      /Your delivery fee of ₹20 is back on the order/,
    );
  });

  it("tells what the shop can do when no rider comes", () => {
    const again = /Book again, or deliver this order yourself\.$/;
    expect(say({ status: "no_rider", ...ended })).toMatch(again);
    expect(say({ status: "cancelled", ...ended })).toMatch(/was cancelled/);
    expect(say({ status: "cancelled", partner_ref: null, ...ended })).toMatch(
      /could not be booked/,
    );
  });

  it("says that it is being cancelled, as long as that can work", () => {
    expect(say({ ...cancelAsked })).toMatch(/^Cancelling the rider/);
    expect(say({ status: "picked_up", ...cancelAsked })).toMatch(
      /^The rider is on the way to the customer/,
    );
  });
});
