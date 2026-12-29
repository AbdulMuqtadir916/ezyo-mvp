import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { borzo } from "./borzo";
import { PartnerRefused, PartnerSilent, type Trip } from "./partner";

const TEST_SERVER =
  "https://robotapitest-in.borzodelivery.com/api/business/1.8";
const LIVE_SERVER = "https://robot-in.borzodelivery.com/api/business/1.8";

const trip: Trip = {
  from: {
    name: "Corner Shop",
    address: "Charminar, Hyderabad",
    lat: 17.3616,
    lng: 78.4747,
    phone: "+918880000001",
  },
  to: {
    address: "Nampally Railway Station, Hyderabad",
    lat: 17.3923,
    lng: 78.4675,
    phone: "+91 88800 00002",
    note: "Beside the clock",
  },
  goods: "Groceries",
  value: 12000,
  weightKg: 5,
};

/** As in Borzo's guide. */
const point = {
  client_order_id: null as string | null,
  courier_visit_datetime: null as string | null,
  is_return_point: false,
  tracking_url: null as string | null,
  delivery: null as { status: string } | null,
};
const order = {
  order_id: 1250032,
  created_datetime: "2026-12-27T22:33:36+05:30",
  status: "available",
  payment_amount: "59.00",
  points: [point, { ...point, delivery: { status: "planned" } }],
  courier: null as { name: string; surname: string; phone: string } | null,
};

const fetched = vi.fn();
const answer = (body: unknown, status = 200) =>
  fetched.mockResolvedValueOnce(Response.json(body, { status }));
const says = (body: object) => answer({ is_successful: true, ...body });
const refuses = (errors: string[], parameter_errors: unknown = null) =>
  answer({ is_successful: false, errors, parameter_errors }, 400);

const request = (index = 0) => {
  const [url, { method, headers, body }] = fetched.mock.calls[index];
  return { url: String(url), method, headers, body: body && JSON.parse(body) };
};

beforeEach(() => {
  vi.stubGlobal("fetch", fetched);
  vi.stubEnv("BORZO_API_KEY", "test-key");
  vi.stubEnv("BORZO_CALLBACK_SECRET", "test-secret");
  vi.stubEnv("BORZO_API_URL", "");
});
afterEach(() => {
  fetched.mockReset();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("the server", () => {
  it("is the one for tests, until a setting names the live one", async () => {
    expect(borzo.isPractice()).toBe(true);
    says({ order, warnings: [] });
    await borzo.price(trip);
    expect(request().url).toBe(`${TEST_SERVER}/calculate-order`);
    expect(request().headers).toMatchObject({ "x-dv-auth-token": "test-key" });

    vi.stubEnv("BORZO_API_URL", LIVE_SERVER);
    expect(borzo.isPractice()).toBe(false);
    says({ order, warnings: [] });
    await borzo.price(trip);
    expect(request(1).url).toBe(`${LIVE_SERVER}/calculate-order`);
  });

  it("is not asked without a key", async () => {
    vi.stubEnv("BORZO_API_KEY", "");
    await expect(borzo.price(trip)).rejects.toMatchObject({ isOurFault: true });
    expect(fetched).not.toHaveBeenCalled();
  });
});

describe("price", () => {
  it("is in paise, for a rider who takes cash only at the shop", async () => {
    vi.stubEnv("BORZO_API_URL", LIVE_SERVER);
    says({ order: { ...order, payment_amount: "170.5" }, warnings: [] });
    expect(await borzo.price(trip)).toBe(17050);
    expect(request().body).toEqual({
      matter: "Groceries",
      vehicle_type_id: 8,
      total_weight_kg: 5,
      payment_method: "cash",
      points: [
        {
          address: "Charminar, Hyderabad",
          latitude: "17.3616",
          longitude: "78.4747",
          contact_person: { phone: "918880000001", name: "Corner Shop" },
          note: null,
          is_order_payment_here: true,
        },
        {
          address: "Nampally Railway Station, Hyderabad",
          latitude: "17.3923",
          longitude: "78.4675",
          contact_person: { phone: "918880000002" },
          note: "Beside the clock",
        },
      ],
    });
  });

  it.each([
    [1, { address: ["invalid_region"] }, /^Riders don't go to this address/],
    [0, { address: ["address_not_found"] }, /^Riders don't come to .* shop/],
    [1, { latitude: ["coordinates_out_of_bounds"] }, /^Riders don't go/],
    [1, { contact_person: { phone: ["invalid_phone"] } }, /of the customer/],
    [0, { contact_person: { phone: ["invalid_phone"] } }, /of your shop/],
  ])(
    "is not named when a booking would be refused: point %i, %j",
    async (index, problem, message) => {
      const points: unknown[] = [null, null];
      points[index] = problem;
      says({
        order,
        warnings: ["invalid_parameters"],
        parameter_warnings: { points },
      });
      const refusal = await borzo.price(trip).catch((error) => error);
      expect(refusal).toBeInstanceOf(PartnerRefused);
      expect(refusal.message).toMatch(message);
      expect(refusal.isOurFault).toBe(false);
    },
  );

  it("is not named for a way that no rider goes", async () => {
    const problem = { address: ["different_regions"] };
    says({
      order,
      warnings: ["invalid_parameters"],
      parameter_warnings: { points: [problem, problem] },
    });
    await expect(borzo.price(trip)).rejects.toThrow("Riders don't go to this");
  });

  it("is not named when Ezyo's account would have to pay", async () => {
    vi.stubEnv("BORZO_API_URL", LIVE_SERVER);
    says({
      order,
      warnings: ["invalid_parameters"],
      parameter_warnings: { payment_method: ["invalid_enum_value"] },
    });
    await expect(borzo.price(trip)).rejects.toMatchObject({
      isOurFault: true,
      codes: ["invalid_parameters", "payment_method: invalid_enum_value"],
    });
  });

  it("does not need cash for practice, which our account there can't do", async () => {
    says({ order, warnings: [] });
    expect(await borzo.price(trip)).toBe(5900);
    expect(request().body).not.toHaveProperty("payment_method");
  });

  it.each([null, "", "free", "-5.00"])(
    "has to be a price: %j",
    async (sent) => {
      says({ order: { ...order, payment_amount: sent }, warnings: [] });
      await expect(borzo.price(trip)).rejects.toThrow(PartnerSilent);
    },
  );
});

describe("book", () => {
  it("sends our number along, and that the shop pays", async () => {
    vi.stubEnv("BORZO_API_URL", LIVE_SERVER);
    says({ order });
    expect(await borzo.book(trip, "our-ref")).toEqual({
      ref: "1250032",
      status: "searching",
      fee: 5900,
      rider: null,
      trackingUrl: null,
    });
    expect(request()).toMatchObject({
      url: `${LIVE_SERVER}/create-order`,
      method: "POST",
      body: {
        payment_method: "cash",
        points: [
          { client_order_id: "our-ref", is_order_payment_here: true },
          { client_order_id: "our-ref" },
        ],
      },
    });
  });

  it("tells who comes, and where to follow them", async () => {
    says({
      order: {
        ...order,
        status: "active",
        points: [
          point,
          { ...point, tracking_url: "https://example.com/t/1" },
          { ...point, tracking_url: "https://example.com/t/2" },
        ],
        courier: { name: "Ravi", surname: "K", phone: "918880000009" },
      },
    });
    expect(await borzo.book(trip, "our-ref")).toMatchObject({
      status: "rider_found",
      rider: { name: "Ravi K", phone: "+918880000009" },
      trackingUrl: "https://example.com/t/1",
    });
  });

  it.each(["javascript:alert(1)", "http://example.com/t/1", "", null])(
    "makes no link of %j",
    async (tracking_url) => {
      says({
        order: { ...order, points: [point, { ...point, tracking_url }] },
      });
      expect((await borzo.book(trip, "our-ref")).trackingUrl).toBeNull();
    },
  );

  it("says what is wrong on our side only in the codes", async () => {
    refuses(["invalid_auth_token"]);
    const refusal = await borzo.book(trip, "our-ref").catch((error) => error);
    expect(refusal).toMatchObject({
      isOurFault: true,
      codes: ["invalid_auth_token"],
    });
    expect(refusal.message).toMatch(/^Riders can't be booked at the moment/);
  });

  it.each([
    ["no connection", () => fetched.mockRejectedValueOnce(new TypeError("x"))],
    [
      "a page instead of an answer",
      () => fetched.mockResolvedValueOnce(new Response("<html>")),
    ],
    ["a breakdown", () => answer({ is_successful: false }, 500)],
    ["a breakdown with a code", () => refuses(["unexpected_error"])],
    ["nothing in the answer", () => answer(null)],
  ])("does not know whether it worked: %s", async (_, fail) => {
    fail();
    await expect(borzo.book(trip, "our-ref")).rejects.toThrow(PartnerSilent);
  });
});

describe("status", () => {
  const read = async (
    status: string,
    delivery: string | null,
    wasAtShop = false,
  ) => {
    says({
      orders: [
        {
          ...order,
          status,
          points: [
            {
              ...point,
              courier_visit_datetime: wasAtShop ? order.created_datetime : null,
            },
            { ...point, delivery: delivery && { status: delivery } },
          ],
        },
      ],
    });
    const { rides, problems } = await borzo.look(["1250032"]);
    if (problems.length > 0) throw problems[0];
    return rides[0].status;
  };

  it.each([
    ["new", "planned", "searching"],
    ["available", "planned", "searching"],
    ["available", null, "searching"],
    ["delayed", "delayed", "searching"],
    ["active", "planned", "rider_found"],
    ["active", "courier_assigned", "rider_found"],
    ["active", "courier_departed", "rider_found"],
    ["active", "courier_at_pickup", "at_shop"],
    ["active", "parcel_picked_up", "picked_up"],
    ["active", "courier_arrived", "picked_up"],
    ["active", "finished", "delivered"],
    ["completed", "finished", "delivered"],
    ["active", "reattempt_planned", "picked_up"],
    ["delayed", "reattempt_planned", "picked_up"],
    ["completed", "reattempt_finished", "delivered"],
    ["active", "return_planned", "returning"],
    ["available", "return_planned", "returning"],
    ["active", "return_courier_picked_up", "returning"],
    ["completed", "return_finished", "returned"],
    ["canceled", "canceled", "cancelled"],
    ["canceled", "planned", "cancelled"],
  ])(
    "%s with a delivery that is %s: %s",
    async (status, delivery, expected) => {
      expect(await read(status, delivery)).toBe(expected);
    },
  );

  it("is searching again when the rider cancelled", async () => {
    expect(await read("reactivated", "courier_assigned")).toBe("searching");
    expect(await read("available", "courier_at_pickup")).toBe("searching");
  });

  it("is on the way to the shop first, then to the customer", async () => {
    expect(await read("active", "active")).toBe("rider_found");
    expect(await read("active", "active", true)).toBe("picked_up");
  });

  it("is not guessed when it is new to us", async () => {
    await expect(read("teleported", "beamed")).rejects.toThrow(PartnerSilent);
  });
});

describe("look and find", () => {
  it("asks for all bookings at once", async () => {
    says({ orders: [{ ...order, order_id: 7 }, order] });
    const { rides, problems } = await borzo.look(["1250032", "7"]);
    expect(rides.map(({ ref }) => ref)).toEqual(["1250032", "7"]);
    expect(problems).toEqual([]);
    const { url, method } = request();
    expect(method).toBe("GET");
    const query = new URL(url).searchParams;
    expect(query.getAll("order_id[]")).toEqual(["1250032", "7"]);
    expect(query.get("count")).toBe("50");
  });

  it("asks for at most 50 at a time, and for nothing without a booking", async () => {
    const all = Array.from({ length: 51 }, (_, index) => index);
    says({
      orders: all.slice(0, 50).map((order_id) => ({ ...order, order_id })),
    });
    says({ orders: [{ ...order, order_id: 50 }] });
    const { rides } = await borzo.look(all.map(String));
    expect(rides.map(({ ref }) => ref)).toEqual(all.map(String));
    expect(fetched).toHaveBeenCalledTimes(2);
    expect(await borzo.look([])).toEqual({ rides: [], problems: [] });
    expect(fetched).toHaveBeenCalledTimes(2);
  });

  it("goes on after a booking that is gone or can't be read", async () => {
    const strange = { ...order, order_id: 7, status: "teleported" };
    const broken = { ...order, order_id: 8, courier: { name: "Ravi" } };
    says({ orders: [strange, broken, order] });
    const { rides, problems } = await borzo.look(["6", "7", "8", "1250032"]);
    expect(rides.map(({ ref }) => ref)).toEqual(["1250032"]);
    expect(problems.map(String)).toEqual([
      expect.stringContaining("Borzo has no booking 6."),
      expect.stringContaining("Borzo has a new status: teleported"),
      expect.stringContaining("TypeError"),
    ]);
  });

  const since = new Date("2026-12-27T17:00:00Z");
  const page = (created_datetime: string) =>
    Array.from({ length: 50 }, () => ({ ...order, created_datetime }));

  it("finds a booking by our number, also on a later page", async () => {
    const mine = {
      ...order,
      order_id: 8,
      points: [point, { ...point, client_order_id: "our-ref" }],
    };
    says({ orders: page("2026-12-27T22:40:00+05:30") });
    says({ orders: [order, mine] });
    expect(await borzo.find("our-ref", since)).toMatchObject({ ref: "8" });
    expect(new URL(request(1).url).searchParams.get("offset")).toBe("50");
  });

  it("stops at the bookings that are older", async () => {
    says({ orders: page("2026-12-27T22:20:00+05:30") });
    expect(await borzo.find("our-ref", since)).toBeNull();
    says({ orders: [] });
    expect(await borzo.find("our-ref", since)).toBeNull();
    expect(fetched).toHaveBeenCalledTimes(2);
  });
});

describe("cancel", () => {
  it("cancels, and does not take the price for the cost", async () => {
    says({ order: { ...order, status: "canceled" } });
    expect(await borzo.cancel("1250032")).toMatchObject({
      status: "cancelled",
      fee: null,
    });
    expect(request().body).toEqual({ order_id: 1250032 });
  });

  it.each([
    ["it is cancelled already", "canceled", "cancelled"],
    ["it is too late", "completed", "delivered"],
  ])("tells how the ride is when %s", async (_, status, expected) => {
    refuses(["order_cannot_be_canceled"]);
    says({ orders: [{ ...order, status, points: [point, point] }] });
    expect((await borzo.cancel("1250032")).status).toBe(expected);
  });

  it("fails when there is no such ride", async () => {
    refuses(["invalid_parameters"], { order_id: ["invalid_order"] });
    says({ orders: [] });
    await expect(borzo.cancel("1")).rejects.toMatchObject({ isOurFault: true });
  });
});

describe("messages", () => {
  const sign = (body: string, secret = "test-secret") =>
    createHmac("sha256", secret).update(body).digest("hex");
  const delivery = JSON.stringify({ delivery: { order_id: 5 } });

  const read = (body: string, signature: string | null) =>
    borzo.readMessage(
      body,
      new Headers(signature === null ? {} : { "x-dv-signature": signature }),
    );

  it("name the booking they are about", () => {
    const about = JSON.stringify({ order: { order_id: 1250032 } });
    expect(read(about, sign(about))).toEqual({ ref: "1250032" });
    expect(read(delivery, sign(delivery))).toEqual({ ref: "5" });
    expect(read("{}", sign("{}"))).toEqual({ ref: null });
  });

  it.each([null, "", "nonsense", sign(delivery, "other"), sign("{}")])(
    "need Borzo's signature, not %j",
    (signature) => expect(read(delivery, signature)).toBeNull(),
  );

  it("are refused while there is no secret", () => {
    vi.stubEnv("BORZO_CALLBACK_SECRET", "");
    expect(read(delivery, sign(delivery, ""))).toBeNull();
  });
});
