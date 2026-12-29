import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RiderPartner, Trip } from "./partner";

vi.mock("server-only", () => ({}));

const trip: Trip = {
  from: {
    name: "Corner Shop",
    address: "Charminar, Hyderabad",
    lat: 17.3616,
    lng: 78.4747,
    phone: "+918880000001",
  },
  to: {
    address: "Nampally Railway Station, Hyderabad 500001",
    lat: 17.3923,
    lng: 78.4675,
    phone: "+918880000002",
    note: "Beside the clock",
  },
  goods: "Groceries",
  value: 12050,
  weightKg: 5,
};
const REF = "a".repeat(32);

/** What the stand-in says to each request, by the start of its path. */
let answers: Record<string, unknown[]>;
let asked: { path: string; body: unknown; login: string | undefined }[];
const to = (path: string) => asked.filter((one) => one.path.startsWith(path));

const order = (more: object = {}) => ({
  data: [
    { id: 1, channel_order_id: "another", status: "NEW", shipments: [] },
    {
      id: 77,
      channel_order_id: REF,
      status: "NEW",
      shipments: [{ awb: "SRQ1" }],
      pickup_boy_name: "Ravi",
      pickup_boy_contact_no: "9988776655",
      ...more,
    },
  ],
});
const track = (status: number | string, more: object = {}) => ({
  tracking_data: {
    track_status: 1,
    shipment_status: status,
    track_url: "https://track.example/SRQ1",
    ...more,
  },
});

let quick: RiderPartner;
beforeEach(async () => {
  vi.useFakeTimers({
    now: new Date("2026-12-29T20:05:00Z"),
    toFake: ["Date"],
  });
  vi.stubEnv("SHIPROCKET_EMAIL", "ezyo@example.com");
  vi.stubEnv("SHIPROCKET_PASSWORD", "test-password");
  vi.stubEnv("SHIPROCKET_WEBHOOK_TOKEN", "test-token");
  vi.stubEnv("SHIPROCKET_API_URL", "");
  asked = [];
  answers = {
    "auth/login": [{ token: "first" }, { token: "second" }],
    "settings/company/addpickup": [{ success: true }],
    "orders/create/adhoc": [{ order_id: 77, shipment_id: 88, status: "NEW" }],
    "courier/assign/awb": [{ awb_assign_status: 1 }],
    "orders/cancel": [{ status_code: 200 }],
    "orders?": [order()],
    "courier/track/awb/SRQ1": [track(83)],
  };
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const path = url.replace("https://apiv2.shiprocket.in/v1/external/", "");
    const { authorization } = init.headers as Record<string, string>;
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    asked.push({ path, body, login: authorization });
    const key = Object.keys(answers).find((start) => path.startsWith(start));
    const list = answers[key ?? ""];
    if (!list) throw new Error(`Nobody asked for ${path} in this test.`);
    // The last answer stays.
    const answer = list.length > 1 ? list.shift() : list[0];
    if (answer instanceof Error) throw answer;
    return answer instanceof Response ? answer.clone() : Response.json(answer);
  });
  // It keeps its login, so every test starts with a new one.
  vi.resetModules();
  ({ quick } = await import("./quick"));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const status = (code: number, message: unknown = "No.") =>
  Response.json({ message, status_code: code }, { status: code });

describe("the login", () => {
  it("is used again, and made new when it has run out", async () => {
    answers["courier/track/awb/SRQ1"] = [track(83), status(401), track(83)];
    await quick.look([REF]);
    await quick.look([REF]);
    expect(to("auth/login")).toHaveLength(2);
    expect(asked.map(({ login }) => login)).toEqual([
      undefined,
      "Bearer first",
      "Bearer first",
      "Bearer first",
      "Bearer first",
      undefined,
      "Bearer second",
    ]);
  });

  it("is our fault when it is missing or wrong", async () => {
    answers["auth/login"] = [status(403)];
    await expect(quick.price(trip)).rejects.toMatchObject({ isOurFault: true });

    expect(quick.isSetUp()).toBe(true);
    vi.stubEnv("SHIPROCKET_PASSWORD", "");
    expect(quick.isSetUp()).toBe(false);
    await expect(quick.price(trip)).rejects.toMatchObject({ isOurFault: true });
    expect(asked).toHaveLength(1);
  });

  it("is tried again later when there was no answer", async () => {
    answers["auth/login"] = [new Error("No network."), { token: "first" }];
    answers["courier/serviceability"] = [{ data: [{ rates: "60" }] }];
    await expect(quick.price(trip)).rejects.toThrow(/no answer to auth/);
    expect(await quick.price(trip)).toBe(6000);
  });
});

describe("price", () => {
  it("is in paise, for the way between the two points", async () => {
    answers["courier/serviceability"] = [
      { status: 1, data: [{ courier_name: "Quick", rates: "345.3" }] },
    ];
    expect(await quick.price(trip)).toBe(34530);
    const query = new URLSearchParams(to("courier/")[0].path.split("?")[1]);
    expect(Object.fromEntries(query)).toMatchObject({
      is_new_hyperlocal: "1",
      lat_from: "17.3616",
      long_from: "78.4747",
      lat_to: "17.3923",
      long_to: "78.4675",
      delivery_postcode: "500001",
      weight: "5",
    });
  });

  it("is not there when no rider goes there", async () => {
    answers["courier/serviceability"] = [{ status: 1, data: [] }];
    await expect(quick.price(trip)).rejects.toMatchObject({
      name: "PartnerRefused",
      message: expect.stringMatching(/^Riders don't go to this address/),
      isOurFault: false,
    });
  });

  it.each([[new Response("")], [{ data: [{ rates: "" }] }], [status(502)]])(
    "is unknown without a proper answer",
    async (answer) => {
      answers["courier/serviceability"] = [answer];
      await expect(quick.price(trip)).rejects.toMatchObject({
        name: "PartnerSilent",
      });
    },
  );
});

describe("booking", () => {
  it("makes an order that the customer pays the rider for, and calls one", async () => {
    expect(await quick.book(trip, REF)).toEqual({
      ref: REF,
      status: "searching",
      fee: null,
      rider: null,
      trackingUrl: null,
    });
    const [pickup] = to("settings/").map(({ body }) => body);
    expect(pickup).toMatchObject({
      name: "Shop Corner Shop",
      phone: "8880000001",
      address: "Charminar, Hyderabad, at 17.36160 78.47470, call 8880000001",
      lat: 17.3616,
      long: 78.4747,
    });
    const { pickup_location: nickname } = pickup as Record<string, string>;
    expect(nickname).toMatch(/^ezyo-[0-9a-f]{24}$/);
    expect(to("orders/create")[0].body).toMatchObject({
      order_id: REF,
      // In India it is the next day.
      order_date: "2026-12-30 01:35",
      shipping_method: "HL",
      pickup_location: nickname,
      billing_address:
        "Nampally Railway Station, Hyderabad 500001, Beside the clock",
      billing_phone: "8880000002",
      billing_pincode: "500001",
      latitude: 17.3923,
      longitude: 78.4675,
      order_items: [{ name: "Groceries", units: 1, selling_price: 120.5 }],
      sub_total: 120.5,
      weight: 5,
      payment_method: "Prepaid",
      collect_shipping_fees: true,
    });
    expect(to("courier/assign")[0].body).toEqual({
      shipment_id: 88,
      is_return: 0,
    });
  });

  it("uses a pick-up address again that is there already", async () => {
    answers["settings/company/addpickup"] = [
      status(400, "Address nick name already exists"),
    ];
    expect((await quick.book(trip, REF)).status).toBe("searching");

    answers["settings/company/addpickup"] = [status(422, "Something else")];
    await expect(quick.book(trip, REF)).rejects.toMatchObject({
      isOurFault: true,
    });
  });

  it("fails when no rider was called, such as without money in our wallet", async () => {
    answers["courier/assign/awb"] = [
      { status_code: 350, message: "Please recharge your wallet." },
    ];
    await expect(quick.book(trip, REF)).rejects.toMatchObject({
      name: "PartnerRefused",
      isOurFault: true,
      codes: ["350: Please recharge your wallet."],
    });
    expect(to("orders/cancel")[0].body).toEqual({ ids: [77] });
  });

  it("takes its order back when the rider is refused, but not without an answer", async () => {
    answers["courier/assign/awb"] = [
      status(400, "Not serviceable."),
      status(502),
    ];
    await expect(quick.book(trip, REF)).rejects.toMatchObject({
      name: "PartnerRefused",
    });
    expect(to("orders/cancel")[0].body).toEqual({ ids: [77] });

    // A rider may be on the way.
    await expect(quick.book(trip, REF)).rejects.toMatchObject({
      name: "PartnerSilent",
    });
    expect(to("orders/cancel")).toHaveLength(1);
  });

  it("needs Indian numbers", async () => {
    const abroad = { ...trip, to: { ...trip.to, phone: "+16505550106" } };
    await expect(quick.book(abroad, REF)).rejects.toMatchObject({
      message: "A rider needs an Indian phone number of the customer.",
    });
    expect(to("orders/create")).toHaveLength(0);
  });
});

describe("a ride", () => {
  const look = async () => {
    const { rides, problems } = await quick.look([REF]);
    if (problems.length > 0) throw problems[0];
    return rides[0];
  };

  it("says who the rider is, and where", async () => {
    answers["courier/track/awb/SRQ1"] = [track(81)];
    expect(await look()).toEqual({
      ref: REF,
      status: "at_shop",
      fee: null,
      rider: { name: "Ravi", phone: "+919988776655" },
      trackingUrl: "https://track.example/SRQ1",
    });
  });

  it.each([
    [83, "searching"],
    [80, "searching"],
    [1, "rider_found"],
    [79, "rider_found"],
    ["81", "at_shop"],
    [42, "picked_up"],
    [82, "picked_up"],
    [21, "picked_up"],
    [7, "delivered"],
    [9, "returning"],
    [10, "returned"],
    [8, "cancelled"],
  ])("with their number %s is %s", async (id, wanted) => {
    answers["courier/track/awb/SRQ1"] = [track(id)];
    expect((await look()).status).toBe(wanted);
  });

  it("has no rider before there is one", async () => {
    answers["orders?"] = [order({ pickup_boy_name: "" })];
    answers["courier/track/awb/SRQ1"] = [track(1)];
    expect(await look()).toMatchObject({ status: "searching", rider: null });

    const error = "Aahh! There is no activities found in our DB.";
    answers["courier/track/awb/SRQ1"] = [track("", { track_status: 0, error })];
    expect((await look()).status).toBe("searching");
  });

  it("that can't be read is a problem, and the others still come", async () => {
    answers["courier/track/awb/SRQ1"] = [track(999)];
    await expect(look()).rejects.toThrow(/new status: 999/);
    answers["courier/track/awb/SRQ1"] = [track(7)];
    const { rides, problems } = await quick.look([REF, "unknown"]);
    expect(rides.map(({ ref }) => ref)).toEqual([REF]);
    expect(String(problems[0])).toMatch(/no order unknown/);
  });

  it("is cancelled by its number there", async () => {
    answers["courier/track/awb/SRQ1"] = [track(16)];
    expect((await quick.cancel(REF)).status).toBe("cancelled");
    expect(to("orders/cancel")[0].body).toMatchObject({ ids: [77] });
  });

  it("goes on when it is too late to cancel it", async () => {
    answers["orders/cancel"] = [status(400)];
    answers["courier/track/awb/SRQ1"] = [track(42)];
    expect((await quick.cancel(REF)).status).toBe("picked_up");
  });
});

describe("a booking whose answer got lost", () => {
  const find = (secondsAgo: number) =>
    quick.find(REF, new Date(Date.now() - secondsAgo * 1000));

  it("is found by our number", async () => {
    expect(await find(5)).toMatchObject({ ref: REF, status: "searching" });
    answers["orders?"] = [{ data: [] }];
    expect(await find(500)).toBeNull();
  });

  it("is taken back when no rider was called, but not while we book", async () => {
    answers["orders?"] = [order({ shipments: [{ awb: "" }] })];
    expect(await find(59)).toBeNull();
    expect(to("orders/cancel")).toHaveLength(0);
    expect(await find(61)).toMatchObject({ ref: REF, status: "cancelled" });
    expect(to("orders/cancel")[0].body).toEqual({ ids: [77] });
  });
});

describe("a message", () => {
  const read = (token: string | null, body = `{"order_id":"${REF}"}`) =>
    quick.readMessage(body, new Headers(token ? { "x-api-key": token } : {}));

  it("names our number", () => {
    expect(read("test-token")).toEqual({ ref: REF });
    expect(read("test-token", "{}")).toEqual({ ref: null });
  });

  it.each([null, "test", "test-token-2"])("needs our token, not %j", (token) =>
    expect(read(token)).toBeNull(),
  );

  it("is refused while there is no token", () => {
    vi.stubEnv("SHIPROCKET_WEBHOOK_TOKEN", "");
    expect(read("")).toBeNull();
    expect(read("test-token")).toBeNull();
  });
});
