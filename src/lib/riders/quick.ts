import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import {
  PartnerRefused,
  PartnerSilent,
  type Ride,
  type RiderPartner,
  type RideStatus,
  type Stop,
} from "./partner";

/**
 * Shiprocket Quick: riders within a city. The guide: https://apidocs.shiprocket.in
 *
 * Written from the guide, and tried with a stand-in only: there is no server for tests, and
 * every booking on the real one sends a rider. It stays off until somebody has tried it.
 *
 * The rider collects the fee from the customer (collect_shipping_fees), so that Ezyo needs no
 * money in Shiprocket's wallet for it.
 */
const LIVE_SERVER = "https://apiv2.shiprocket.in/v1/external";
/** Only a stand-in for tests has another address. */
const server = () => process.env.SHIPROCKET_API_URL || LIVE_SERVER;

const ANSWER_WITHIN_MS = 15_000;
/** Booking takes two requests. For so long, one without a rider can be in the middle of it. */
const BOOKING_TAKES_MS = 60_000;
/** Of an address. */
const MOST_LETTERS = 190;
const CITY = {
  city: "Hyderabad",
  state: "Telangana",
  country: "India",
  pin: "500001",
};

type QuickOrder = {
  id: number;
  /** Our own number. */
  channel_order_id: string;
  status: string;
  shipments: { awb: string | null }[];
  pickup_boy_name?: string | null;
  pickup_boy_contact_no?: string | null;
};

export const quick: RiderPartner = {
  name: "Shiprocket Quick",
  paidBy: "customer",
  isSetUp: () =>
    Boolean(process.env.SHIPROCKET_EMAIL && process.env.SHIPROCKET_PASSWORD),
  isPractice: () => server() !== LIVE_SERVER,

  async price({ from, to, weightKg, value }) {
    const query = new URLSearchParams({
      is_new_hyperlocal: "1",
      lat_from: String(from.lat),
      long_from: String(from.lng),
      lat_to: String(to.lat),
      long_to: String(to.lng),
      pickup_postcode: pinOf(from.address),
      delivery_postcode: pinOf(to.address),
      weight: String(weightKg),
      cod: "0",
      declared_value: String(value / 100),
    });
    const answer = await ask<{
      data?: { rates?: string | number }[];
    } | null>(`courier/serviceability/?${query}`);
    // It answers with nothing at all when it could not look.
    if (!answer) throw new PartnerSilent("Shiprocket sent no prices.");
    const [courier] = Array.isArray(answer.data) ? answer.data : [];
    if (!courier) throw refusal(["no rider for this way"]);
    return toPaise(courier.rates);
  },

  async book(trip, ourRef) {
    const { from, to, goods, value, weightKg } = trip;
    const order = await ask<{ order_id: number; shipment_id: number }>(
      "orders/create/adhoc",
      {
        order_id: ourRef,
        order_date: inIndia(new Date()),
        shipping_method: "HL",
        pickup_location: await addPickup(from),
        // Nobody needs the name of the customer.
        billing_customer_name: "Ezyo customer",
        billing_last_name: "",
        billing_address: [to.address, to.note]
          .filter(Boolean)
          .join(", ")
          .slice(0, MOST_LETTERS),
        billing_city: CITY.city,
        billing_state: CITY.state,
        billing_country: CITY.country,
        billing_pincode: pinOf(to.address),
        billing_email: process.env.SHIPROCKET_EMAIL,
        billing_phone: toTenDigits(to.phone, "the customer"),
        shipping_is_billing: true,
        latitude: to.lat,
        longitude: to.lng,
        order_items: [
          { name: goods, sku: "order", units: 1, selling_price: value / 100 },
        ],
        sub_total: value / 100,
        weight: weightKg,
        payment_method: "Prepaid",
        collect_shipping_fees: true,
      },
    );
    try {
      await callRider(order.shipment_id);
    } catch (error) {
      // So that nobody calls a rider for it later, by hand. Without an answer, one may be on
      // the way: then `find` looks.
      if (error instanceof PartnerRefused) {
        await ask("orders/cancel", { ids: [order.order_id] }).catch(() => null);
      }
      throw error;
    }
    return { ...NO_RIDER_YET, ref: ourRef };
  },

  async find(ourRef, since) {
    const order = await findOrder(ourRef);
    if (!order) return null;
    if (awbOf(order) || isCancelled(order)) return toRide(order);
    if (Date.now() - since.getTime() < BOOKING_TAKES_MS) return null;
    // The booking broke off before a rider was called. The shop can start again.
    await ask("orders/cancel", { ids: [order.id] });
    return { ...NO_RIDER_YET, ref: ourRef, status: "cancelled" };
  },

  async look(refs) {
    const rides: Ride[] = [];
    const problems: unknown[] = [];
    await Promise.all(
      refs.map(async (ref) => {
        try {
          rides.push(await toRide(await mustFind(ref)));
        } catch (problem) {
          problems.push(problem);
        }
      }),
    );
    return { rides, problems };
  },

  async cancel(ref) {
    const order = await mustFind(ref);
    try {
      await ask("orders/cancel", {
        ids: [order.id],
        reason: "The shop does not need the rider any more.",
      });
    } catch (error) {
      // It is too late, or an earlier try worked.
      if (!(error instanceof PartnerRefused)) throw error;
    }
    return toRide(await mustFind(ref));
  },

  readMessage(body, headers) {
    const token = process.env.SHIPROCKET_WEBHOOK_TOKEN;
    const given = headers.get("x-api-key");
    if (!token || !given) return null;
    if (!timingSafeEqual(hash(token), hash(given))) return null;
    const { order_id: ref } = Object(JSON.parse(body)) as {
      order_id?: unknown;
    };
    return { ref: ref ? String(ref) : null };
  },
};

const NO_RIDER_YET = {
  status: "searching",
  fee: null,
  rider: null,
  trackingUrl: null,
} as const;

const hash = (text: string) => createHash("sha256").update(text).digest();

// Requests --------------------------------------------------------------------

/** Lasts for about ten days. */
let login: Promise<string> | undefined;

async function logIn(): Promise<string> {
  const { SHIPROCKET_EMAIL: email, SHIPROCKET_PASSWORD: password } =
    process.env;
  if (!email || !password) {
    throw refusal(["SHIPROCKET_EMAIL or SHIPROCKET_PASSWORD is missing"]);
  }
  const { status, answer } = await send("auth/login", { email, password });
  const { token } = Object(answer) as { token?: string };
  if (token) return token;
  if (status >= 500 || status === 429) {
    throw new PartnerSilent(`Shiprocket could not log us in: ${status}.`);
  }
  throw refusal([`Shiprocket does not accept our login: ${status}`]);
}

async function send(path: string, body?: object, token?: string) {
  const [name] = path.split("?");
  try {
    const response = await fetch(`${server()}/${path}`, {
      method: body ? "POST" : "GET",
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(ANSWER_WITHIN_MS),
    });
    const text = await response.text();
    const answer: unknown = text ? JSON.parse(text) : null;
    return { status: response.status, answer };
  } catch (cause) {
    throw new PartnerSilent(`Shiprocket gave no answer to ${name}.`, { cause });
  }
}

/** With a body it is sent as a POST. */
async function ask<Answer>(path: string, body?: object): Promise<Answer> {
  for (const isLastTry of [false, true]) {
    login ??= logIn();
    const token = await login.catch((error) => {
      login = undefined;
      throw error;
    });
    const { status, answer } = await send(path, body, token);
    if (status >= 200 && status < 300) return answer as Answer;
    // The login has run out.
    if (status === 401) login = undefined;
    if (status === 401 && !isLastTry) continue;

    const [name] = path.split("?");
    if (status >= 500 || status === 429) {
      throw new PartnerSilent(`Shiprocket could not answer ${name}: ${status}`);
    }
    throw refusal([`${name} ${status}`, ...flatten(answer)]);
  }
  throw new Error("Not reached.");
}

/** A "no" can come as an error or as a normal answer, such as without money in our wallet. */
async function callRider(shipmentId: number) {
  const answer = await ask<{
    awb_assign_status?: number;
    status_code?: number;
    message?: string;
    response?: { data?: { awb_assign_error?: string } };
  }>("courier/assign/awb", { shipment_id: shipmentId, is_return: 0 });
  if (answer.awb_assign_status === 1) return;
  const why = answer.response?.data?.awb_assign_error ?? answer.message;
  throw refusal([`${answer.status_code ?? "no rider called"}: ${why}`]);
}

/** The orders of our account carry our own number, which is all that we keep. */
async function findOrder(ref: string): Promise<QuickOrder | undefined> {
  const query = new URLSearchParams({
    filter_by: "channel_order_id",
    filter: ref,
  });
  const { data } = await ask<{ data: QuickOrder[] }>(`orders?${query}`);
  return data.find((order) => order.channel_order_id === ref);
}

async function mustFind(ref: string) {
  const order = await findOrder(ref);
  if (!order) throw new PartnerSilent(`Shiprocket has no order ${ref}.`);
  return order;
}

/**
 * Riders only come to addresses that the account knows by a name. Neither the name nor the
 * address can be used twice, so both say all that matters: place, position and whom to call.
 */
async function addPickup({ name = "", address, lat, lng, phone }: Stop) {
  const digits = toTenDigits(phone, "your shop");
  const place = `${address.slice(0, 120)}, at ${lat.toFixed(5)} ${lng.toFixed(5)}, call ${digits}`;
  const nickname = `ezyo-${hash(place).toString("hex").slice(0, 24)}`;
  try {
    await ask("settings/company/addpickup", {
      pickup_location: nickname,
      // At least three letters.
      name: `Shop ${name}`.trim().slice(0, 100),
      email: process.env.SHIPROCKET_EMAIL,
      phone: digits,
      address: place,
      city: CITY.city,
      state: CITY.state,
      country: CITY.country,
      pin_code: pinOf(address),
      lat,
      long: lng,
    });
  } catch (error) {
    const isKnown =
      error instanceof PartnerRefused &&
      error.codes.some((code) => /already exist/i.test(code));
    if (!isKnown) throw error;
  }
  return nickname;
}

/** An address of ours is one line, and the map often puts the PIN code at its end. */
const pinOf = (address: string) =>
  address
    .match(/\b5\d{2} ?\d{3}\b/g)
    ?.at(-1)
    ?.replace(" ", "") ?? CITY.pin;

function toTenDigits(phone: string, whose: string) {
  const digits = phone.match(/^\+91(\d{10})$/)?.[1];
  if (digits) return digits;
  throw new PartnerRefused(
    `A rider needs an Indian phone number of ${whose}.`,
    ["phone"],
  );
}

/** "2026-12-30 09:05" */
const inIndia = (time: Date) =>
  new Date(time.getTime() + 5.5 * 3_600_000)
    .toISOString()
    .slice(0, 16)
    .replace("T", " ");

// Answers ---------------------------------------------------------------------

const awbOf = (order: QuickOrder) => order.shipments.at(0)?.awb || null;

const isCancelled = (order: QuickOrder) => /^cancell?ed$/i.test(order.status);

async function toRide(order: QuickOrder): Promise<Ride> {
  const ref = order.channel_order_id;
  const cancelled: Ride = { ...NO_RIDER_YET, ref, status: "cancelled" };
  if (isCancelled(order)) return cancelled;
  const awb = awbOf(order);
  if (!awb) throw new PartnerSilent(`Order ${ref} has no rider and no end.`);

  const { tracking_data: tracking } = await ask<{
    tracking_data: {
      track_status: number;
      shipment_status: number | string;
      track_url?: string;
      error?: string;
    };
  }>(`courier/track/awb/${encodeURIComponent(awb)}`);
  const name = order.pickup_boy_name?.trim();
  const phone = order.pickup_boy_contact_no?.replace(/\D/g, "").slice(-10);
  const status = toStatus(tracking, Boolean(name));
  if (status === "cancelled") return cancelled;
  const link = tracking.track_url;
  return {
    ref,
    status,
    fee: null,
    rider:
      name && phone && status !== "searching"
        ? { name, phone: `+91${phone}` }
        : null,
    // The screens make a link of it.
    trackingUrl: link?.startsWith("https://") ? link : null,
  };
}

const STATUSES: Partial<Record<number, RideStatus>> = {
  80: "searching",
  83: "searching",
  88: "searching",
  19: "rider_found",
  79: "rider_found",
  89: "rider_found",
  81: "at_shop",
  6: "picked_up",
  17: "picked_up",
  18: "picked_up",
  // Nobody was there, and the rider tries again.
  21: "picked_up",
  22: "picked_up",
  42: "picked_up",
  82: "picked_up",
  7: "delivered",
  9: "returning",
  40: "returning",
  41: "returning",
  46: "returning",
  74: "returning",
  78: "returning",
  10: "returned",
  14: "returned",
  8: "cancelled",
  16: "cancelled",
  45: "cancelled",
};

function toStatus(
  tracking: { track_status: number; shipment_status: unknown; error?: string },
  hasRider: boolean,
): RideStatus {
  const { track_status, shipment_status, error = "" } = tracking;
  if (track_status !== 1) {
    // Right after the booking.
    if (/no activities/i.test(error)) return "searching";
    throw new PartnerSilent(`Shiprocket can't follow a ride: ${error}`);
  }
  const id = Number(shipment_status);
  // It has the number of a shipment, which can be before and after a rider was found.
  if (id === 1) return hasRider ? "rider_found" : "searching";
  const status = STATUSES[id];
  if (!status) throw new PartnerSilent(`Shiprocket has a new status: ${id}.`);
  return status;
}

/** 345.3 or "345.30" becomes 34530. */
function toPaise(rupees: string | number | undefined): number {
  const amount = String(rupees);
  if (!/^\d+(\.\d+)?$/.test(amount) || Number(amount) === 0) {
    throw new PartnerSilent(`Shiprocket sent no price: ${amount}.`);
  }
  return Math.round(Number(amount) * 100);
}

// Refusals in words -----------------------------------------------------------

function refusal(codes: string[]): PartnerRefused {
  if (codes.some((code) => /no rider for|not serviceable/i.test(code))) {
    return new PartnerRefused(
      "Riders don't go to this address. Deliver this order yourself.",
      codes,
    );
  }
  // Also when our account needs money in its wallet: the shop can't change that.
  return new PartnerRefused(
    "Riders can't be booked at the moment. Deliver this order yourself, or try again later.",
    codes,
    true,
  );
}

/** Every text of an answer, for our error reports. */
function flatten(answer: unknown): string[] {
  if (typeof answer === "string") return [answer];
  if (answer === null || typeof answer !== "object") return [];
  return Object.values(answer).flatMap(flatten);
}
