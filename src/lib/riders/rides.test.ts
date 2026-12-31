import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PartnerRefused, PartnerSilent, type Ride } from "./partner";

const mocks = vi.hoisted(() => {
  /** What happened, in order. */
  const steps: unknown[][] = [];
  const answers: Record<string, unknown> = {};
  return {
    steps,
    answers,
    captured: vi.fn(),
    sendAlerts: vi.fn(),
    partner: {
      name: "First",
      paidBy: "shop",
      isPractice: () => true,
      price: vi.fn(),
      book: vi.fn(),
      find: vi.fn(),
      look: vi.fn(),
      cancel: vi.fn(),
    },
    second: {
      name: "Second",
      paidBy: "customer",
      isPractice: () => false,
      price: vi.fn(),
      book: vi.fn(),
      look: vi.fn(),
    },
    /** Notes what it is asked, and answers or fails with what the test wants. */
    database: () => ({
      rpc: (name: string, details: unknown) => ({
        throwOnError: async () => {
          steps.push([name, details]);
          const data = answers[name] ?? null;
          if (data instanceof Error) throw data;
          return { data };
        },
      }),
    }),
  };
});
vi.mock("server-only", () => ({}));
vi.mock("@sentry/nextjs", () => ({ captureException: mocks.captured }));
vi.mock("@/lib/supabase/admin", () => ({ getAdminSupabase: mocks.database }));
vi.mock("@/lib/push/send-alerts", () => ({ sendAlerts: mocks.sendAlerts }));
vi.mock("./partners", () => ({
  PARTNERS: { borzo: mocks.partner, quick: mocks.second },
}));

import { bookRide, checkRides, offerRides, PriceRose } from "./rides";

const { steps, answers, partner, second, captured, sendAlerts } = mocks;
const seller = mocks.database() as unknown as SupabaseClient;
const START = new Date("2026-12-28T12:00:00.000Z");
const at = (seconds: number) =>
  new Date(START.getTime() + seconds * 1000).toISOString();
/** It answers a second later. */
const answersLater =
  <T>(answer: T) =>
  async () => {
    vi.setSystemTime(Date.now() + 1000);
    if (answer instanceof Error) throw answer;
    return answer;
  };

const BOOKING = "11111111-1111-4111-8111-111111111111";
const OUR_REF = BOOKING.replaceAll("-", "");
const way = {
  from: { address: "A" },
  to: { address: "B" },
  goods: "Groceries",
  value: 12000,
};
const ride: Ride = {
  ref: "7",
  status: "searching",
  fee: 8400,
  rider: null,
  trackingUrl: null,
};
const cancelled: Ride = { ...ride, status: "cancelled", fee: null };
const saved = (
  booking_id: string,
  asked_at: string,
  partner_ref: string | null,
  status: string,
  more = {},
) => [
  "save_ride",
  {
    booking_id,
    asked_at,
    partner_ref,
    status,
    fee: status === "cancelled" ? null : 8400,
    rider_name: null,
    rider_phone: null,
    tracking_url: null,
    ...more,
  },
];

beforeEach(() => {
  vi.useFakeTimers({ now: START, toFake: ["Date"] });
  steps.length = 0;
  for (const name in answers) delete answers[name];
  answers.rider_trip = { booked_by: "seller", partners: ["borzo"], ...way };
  answers.request_rider = BOOKING;
  vi.clearAllMocks();
  partner.price.mockImplementation(answersLater(8400));
  partner.book.mockImplementation(answersLater(ride));
  second.price.mockImplementation(answersLater(6000));
  second.book.mockImplementation(answersLater(ride));
});
afterEach(() => vi.useRealTimers());

describe("the offers", () => {
  const first = {
    partner: "borzo",
    name: "First",
    paid_by: "shop",
    fee: 8400,
    is_practice: true,
  };
  const other = {
    partner: "quick",
    name: "Second",
    paid_by: "customer",
    fee: 6000,
    is_practice: false,
  };
  const switchOn = (...partners: string[]) =>
    (answers.rider_trip = { booked_by: "seller", partners, ...way });

  it("come from the partners that are switched on", async () => {
    expect(await offerRides(seller, "order", 5)).toEqual([first]);
    expect(steps).toEqual([["rider_trip", { order_id: "order" }]]);
    expect(partner.price).toHaveBeenCalledWith({ ...way, weightKg: 5 });
    expect(second.price).not.toHaveBeenCalled();

    switchOn("borzo", "quick");
    expect(await offerRides(seller, "order", 5)).toEqual([first, other]);
  });

  it("leave out a partner that can't take the order", async () => {
    switchOn("borzo", "quick");
    const refusal = new PartnerRefused("Not there.", []);
    partner.price.mockRejectedValue(refusal);
    expect(await offerRides(seller, "order", 5)).toEqual([other]);
    expect(captured).not.toHaveBeenCalled();

    const silence = new PartnerSilent("No answer.");
    partner.price.mockRejectedValue(silence);
    expect(await offerRides(seller, "order", 5)).toEqual([other]);
    expect(captured).toHaveBeenCalledExactlyOnceWith(silence);
  });

  it("say why when there is none", async () => {
    switchOn("borzo", "quick");
    const refusal = new PartnerRefused("Not there.", []);
    partner.price.mockRejectedValue(refusal);
    second.price.mockRejectedValue(new PartnerSilent("No answer."));
    await expect(offerRides(seller, "order", 5)).rejects.toBe(refusal);
  });
});

describe("booking", () => {
  const book = (fee = 8400, id: "borzo" | "quick" = "borzo") =>
    bookRide(seller, {
      orderId: "order",
      weightKg: 5,
      partner: id,
      fee,
      paid: 14000,
    });
  const requested = [
    ["rider_trip", { order_id: "order" }],
    [
      "request_rider",
      {
        order_id: "order",
        booked_by: "seller",
        partner: "borzo",
        weight_kg: 5,
        quoted_fee: 8400,
        customer_pays: false,
        paid: 14000,
      },
    ],
  ];

  it("is saved before the partner hears of it, and again with the answer", async () => {
    partner.book.mockImplementation(async () => {
      steps.push(["the partner"]);
      return ride;
    });
    await book();
    expect(steps).toEqual([
      ...requested,
      ["the partner"],
      saved(BOOKING, at(1), "7", "searching"),
    ]);
    expect(partner.book).toHaveBeenCalledWith({ ...way, weightKg: 5 }, OUR_REF);
  });

  it("is made with the partner that the seller picked", async () => {
    await book(6000, "quick");
    expect(partner.book).not.toHaveBeenCalled();
    expect(second.book).toHaveBeenCalledWith({ ...way, weightKg: 5 }, OUR_REF);
    expect(steps[1][1]).toMatchObject({
      partner: "quick",
      quoted_fee: 6000,
      customer_pays: true,
    });
  });

  it("sends no alert to the seller, who sees the answer", async () => {
    answers.save_ride = { order_id: "o", status: "cancelled", tokens: ["t"] };
    await book();
    expect(sendAlerts).not.toHaveBeenCalled();
  });

  it("costs what the seller has seen, or less", async () => {
    await expect(book(8399)).rejects.toThrow(PriceRose);
    expect(steps).toHaveLength(1);
    expect(partner.book).not.toHaveBeenCalled();

    await book(9000);
    expect(partner.book).toHaveBeenCalledTimes(1);
  });

  it("does not reach the partner when the database refuses", async () => {
    answers.request_rider = new Error("A rider is already booked.");
    await expect(book()).rejects.toThrow("already booked");
    expect(partner.book).not.toHaveBeenCalled();

    answers.rider_trip = new Error("No permission.");
    await expect(book()).rejects.toThrow("No permission.");
    expect(partner.price).toHaveBeenCalledTimes(1);
  });

  it("is over when the partner refuses", async () => {
    const refusal = new PartnerRefused("Riders don't go there.", ["x"]);
    partner.book.mockImplementation(answersLater(refusal));
    await expect(book()).rejects.toBe(refusal);
    expect(steps.at(-1)).toEqual(saved(BOOKING, at(1), null, "cancelled"));
  });

  it("stays open when nobody knows whether it worked", async () => {
    const silence = new PartnerSilent("No answer.");
    partner.book.mockImplementation(answersLater(silence));
    await book();
    expect(steps).toEqual(requested);
    expect(captured).toHaveBeenCalledWith(silence);
  });

  it("stays open when the answer can't be saved", async () => {
    answers.save_ride = new Error("The database is down.");
    await book();
    expect(captured).toHaveBeenCalledWith(answers.save_ride);
  });
});

describe("the check of the open rides", () => {
  const open = (more: object = {}) => ({
    id: BOOKING,
    partner: "borzo",
    partner_ref: "7",
    requested_at: at(-60),
    is_late: false,
    is_cancel_asked: false,
    ...more,
  });
  const says = (...rides: Ride[]) =>
    partner.look.mockImplementation(answersLater({ rides, problems: [] }));
  const saves = () => steps.filter(([name]) => name === "save_ride");

  beforeEach(() => {
    answers.open_rides = [open()];
    partner.cancel.mockImplementation(answersLater(cancelled));
  });

  it("saves what the partner says, with the time of the question", async () => {
    const rider = { name: "Ravi", phone: "+918880000009" };
    const trackingUrl = "https://example.com/t";
    says({ ...ride, status: "rider_found", rider, trackingUrl });
    await checkRides();
    expect(steps).toEqual([
      ["open_rides", { only_partner: null, only_ref: null }],
      saved(BOOKING, at(0), "7", "rider_found", {
        rider_name: "Ravi",
        rider_phone: "+918880000009",
        tracking_url: trackingUrl,
      }),
    ]);
    expect(captured).not.toHaveBeenCalled();
  });

  it("can be about one ride", async () => {
    says(ride);
    await checkRides({ partner: "borzo", ref: "7" });
    expect(steps[0]).toEqual([
      "open_rides",
      { only_partner: "borzo", only_ref: "7" },
    ]);
  });

  it("asks each partner about its own rides", async () => {
    answers.open_rides = [
      open({ id: "first", partner_ref: "1" }),
      open({ id: "second", partner_ref: "1", partner: "quick" }),
    ];
    says({ ...ride, ref: "1" });
    second.look.mockResolvedValue({
      rides: [{ ...ride, ref: "1", status: "at_shop" }],
      problems: [],
    });
    await checkRides();
    expect(saves()).toEqual(
      expect.arrayContaining([
        saved("first", at(0), "1", "searching"),
        saved("second", at(1), "1", "at_shop"),
      ]),
    );
  });

  it("goes on with the others when a partner does not answer", async () => {
    answers.open_rides = [open(), open({ id: "second", partner: "quick" })];
    const silence = new PartnerSilent("No answer.");
    partner.look.mockRejectedValue(silence);
    second.look.mockResolvedValue({ rides: [ride], problems: [] });
    await expect(checkRides()).rejects.toBe(silence);
    expect(saves()).toEqual([saved("second", at(0), "7", "searching")]);
  });

  it("tells the shop what it has to know at once", async () => {
    says({ ...ride, status: "at_shop" });
    await checkRides();
    expect(sendAlerts).not.toHaveBeenCalled();

    answers.save_ride = { order_id: "o1", status: "at_shop", tokens: ["t"] };
    await checkRides();
    expect(sendAlerts.mock.calls).toEqual([
      [
        [
          expect.objectContaining({
            title: "The rider is at your shop",
            tokens: ["t"],
            url: "/shop?order=o1",
            tag: "shop-order-o1",
          }),
        ],
      ],
    ]);
  });

  it("does not call it trouble with the ride when an alert fails", async () => {
    answers.save_ride = { order_id: "o1", status: "at_shop", tokens: ["t"] };
    const trouble = new Error("Firebase is down.");
    sendAlerts.mockRejectedValueOnce(trouble);
    says({ ...ride, status: "at_shop" });
    await checkRides();
    expect(captured).toHaveBeenCalledExactlyOnceWith(trouble);
  });

  it("has nothing to save when no ride is open", async () => {
    answers.open_rides = [];
    await checkRides();
    expect(partner.look).not.toHaveBeenCalled();
    expect(steps).toHaveLength(1);
  });

  it.each([
    ["nobody waits for", { is_cancel_asked: true }, "searching", true],
    ["nobody waits for", { is_cancel_asked: true }, "rider_found", true],
    ["nobody waits for", { is_cancel_asked: true }, "at_shop", true],
    ["nobody waits for", { is_cancel_asked: true }, "picked_up", false],
    ["nobody waits for", { is_cancel_asked: true }, "returning", false],
    ["nobody waits for", { is_cancel_asked: true }, "cancelled", false],
    ["no rider came for", { is_late: true }, "searching", true],
    ["no rider came for", { is_late: true }, "rider_found", false],
  ] as const)(
    "looks at a ride that %s (%j, %s): cancel it, %s",
    async (_, booking, status, isCancelled) => {
      answers.open_rides = [open(booking)];
      says({ ...ride, status });
      await checkRides();
      expect(partner.cancel).toHaveBeenCalledTimes(isCancelled ? 1 : 0);
      const [, details] = saves()[0];
      expect(details).toMatchObject(
        isCancelled
          ? { status: "cancelled", asked_at: at(1) }
          : { status, asked_at: at(0) },
      );
    },
  );

  it("goes on when one ride makes trouble", async () => {
    const [stuck, strange] = [
      new PartnerSilent("Stuck."),
      new Error("Strange."),
    ];
    answers.open_rides = [
      open({ id: "first", partner_ref: "1", is_cancel_asked: true }),
      open({ id: "second", partner_ref: "2" }),
      open({ id: "third", partner_ref: "3" }),
    ];
    partner.look.mockImplementation(async () => ({
      rides: [
        { ...ride, ref: "1" },
        { ...ride, ref: "3" },
      ],
      problems: [strange],
    }));
    partner.cancel.mockRejectedValue(stuck);
    await checkRides();
    expect(saves()).toEqual([saved("third", at(0), "3", "searching")]);
    expect(captured.mock.calls).toEqual([[strange], [stuck]]);
  });

  describe("without the partner's answer to the booking", () => {
    beforeEach(() => says());

    it("finds the ride by our number", async () => {
      answers.open_rides = [open({ partner_ref: null })];
      partner.find.mockImplementation(answersLater(ride));
      await checkRides();
      expect(partner.look).toHaveBeenCalledWith([]);
      expect(partner.find).toHaveBeenCalledWith(OUR_REF, new Date(at(-60)));
      expect(saves()).toEqual([saved(BOOKING, at(0), "7", "searching")]);
    });

    it("cancels the ride that it finds, when nobody waits for it", async () => {
      answers.open_rides = [open({ partner_ref: null, is_cancel_asked: true })];
      partner.find.mockImplementation(answersLater(ride));
      await checkRides();
      expect(partner.cancel).toHaveBeenCalledWith("7");
      expect(saves()).toEqual([saved(BOOKING, at(2), "7", "cancelled")]);
    });

    it.each([
      [-119, []],
      [-121, [saved(BOOKING, at(0), null, "cancelled")]],
    ])(
      "gives up after two minutes: asked for at %i s",
      async (since, wanted) => {
        answers.open_rides = [
          open({ partner_ref: null, requested_at: at(since) }),
        ];
        partner.find.mockResolvedValue(null);
        await checkRides();
        expect(saves()).toEqual(wanted);
      },
    );
  });
});
