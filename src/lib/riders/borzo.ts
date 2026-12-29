import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import {
  PartnerRefused,
  PartnerSilent,
  type Ride,
  type RiderPartner,
  type RideStatus,
  type Stop,
  type Trip,
} from "./partner";

// The guide: https://borzodelivery.com/in/business-api/doc
const TEST_SERVER =
  "https://robotapitest-in.borzodelivery.com/api/business/1.8";

/**
 * Real riders cost money, so it takes a setting to get them: BORZO_API_URL is then
 * https://robot-in.borzodelivery.com/api/business/1.8. Each server has its own keys.
 */
const server = () => process.env.BORZO_API_URL || TEST_SERVER;

const ANSWER_WITHIN_MS = 15_000;
const MOTORBIKE = 8;
/** Of an address and a name. */
const MOST_LETTERS = 350;
/** The most bookings that one request can return. */
const PAGE = 50;
/** Borzo's clock and ours can differ. */
const CLOCKS_DIFFER_MS = 5 * 60_000;

type BorzoOrder = {
  order_id: number;
  created_datetime: string;
  status: string;
  payment_amount: string | null;
  points: {
    client_order_id: string | null;
    courier_visit_datetime?: string | null;
    is_return_point?: boolean;
    tracking_url: string | null;
    delivery: { status: string | null } | null;
  }[];
  courier: { name: string; surname: string | null; phone: string } | null;
};

export const borzo: RiderPartner = {
  name: "Borzo",
  paidBy: "shop",
  isSetUp: () => Boolean(process.env.BORZO_API_KEY),
  isPractice: () => server() === TEST_SERVER,

  async price(trip) {
    const answer = await ask<{
      order: BorzoOrder;
      warnings: string[];
      parameter_warnings: unknown;
    }>("calculate-order", toOrder(trip));
    // It names a price even for a way that no rider can take.
    if (answer.warnings.length > 0) {
      throw refusal(answer.warnings, answer.parameter_warnings);
    }
    return toPaise(answer.order.payment_amount);
  },

  async book(trip, ourRef) {
    const { order } = await ask<{ order: BorzoOrder }>(
      "create-order",
      toOrder(trip, ourRef),
    );
    return toRide(order);
  },

  async find(ourRef, since) {
    // The newest come first. Borzo can't search for our number.
    for (let offset = 0; ; offset += PAGE) {
      const { orders } = await ask<{ orders: BorzoOrder[] }>(
        `orders?count=${PAGE}&offset=${offset}`,
      );
      const found = orders.find(({ points }) =>
        points.some((point) => point.client_order_id === ourRef),
      );
      if (found) return toRide(found);
      const oldest = Date.parse(orders.at(-1)?.created_datetime ?? "");
      const isLastPage = orders.length < PAGE;
      if (isLastPage || oldest < since.getTime() - CLOCKS_DIFFER_MS)
        return null;
    }
  },

  async look(refs) {
    const rides: Ride[] = [];
    const problems: unknown[] = [];
    for (let start = 0; start < refs.length; start += PAGE) {
      const wanted = refs.slice(start, start + PAGE);
      const query = new URLSearchParams([
        ["count", String(PAGE)],
        ...wanted.map((ref) => ["order_id[]", ref]),
      ]);
      const { orders } = await ask<{ orders: BorzoOrder[] }>(`orders?${query}`);
      for (const ref of wanted) {
        try {
          const order = orders.find(({ order_id }) => String(order_id) === ref);
          if (!order) throw new PartnerSilent(`Borzo has no booking ${ref}.`);
          rides.push(toRide(order));
        } catch (problem) {
          problems.push(problem);
        }
      }
    }
    return { rides, problems };
  },

  async cancel(ref) {
    try {
      const { order } = await ask<{ order: BorzoOrder }>("cancel-order", {
        order_id: Number(ref),
      });
      return toRide(order);
    } catch (error) {
      if (!(error instanceof PartnerRefused)) throw error;
      // It is too late, or an earlier try worked and its answer got lost.
      const [ride] = (await borzo.look([ref])).rides;
      if (!ride) throw error;
      return ride;
    }
  },

  readMessage(body, headers) {
    const secret = process.env.BORZO_CALLBACK_SECRET;
    const signature = headers.get("x-dv-signature");
    if (!secret || !signature) return null;
    const right = createHmac("sha256", secret).update(body).digest();
    const given = Buffer.from(signature, "hex");
    if (given.length !== right.length || !timingSafeEqual(given, right)) {
      return null;
    }
    const message = JSON.parse(body) as Partial<
      Record<"order" | "delivery", { order_id?: number | null }>
    >;
    const ref = (message.order ?? message.delivery)?.order_id;
    return { ref: ref ? String(ref) : null };
  },
};

// Requests --------------------------------------------------------------------

/** With a body it is sent as a POST. */
async function ask<Answer>(path: string, body?: object): Promise<Answer> {
  const key = process.env.BORZO_API_KEY;
  if (!key) throw refusal(["BORZO_API_KEY is missing"]);

  const [name] = path.split("?");
  let status: number;
  let answer: { is_successful?: unknown; errors?: string[] } & {
    parameter_errors?: unknown;
  };
  try {
    const response = await fetch(`${server()}/${path}`, {
      method: body ? "POST" : "GET",
      headers: { "x-dv-auth-token": key, "content-type": "application/json" },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(ANSWER_WITHIN_MS),
    });
    status = response.status;
    answer = Object(await response.json());
  } catch (cause) {
    throw new PartnerSilent(`Borzo gave no answer to ${name}.`, { cause });
  }
  if (answer.is_successful === true) return answer as Answer;

  const errors = answer.errors ?? [];
  if (status >= 500 || errors.length === 0 || errors.some(isBreakdown)) {
    throw new PartnerSilent(
      `Borzo could not answer ${name}: ${status} ${errors.join()}`,
    );
  }
  throw refusal(errors, answer.parameter_errors);
}

/** Something broke on Borzo's side, perhaps after it made the booking. */
const isBreakdown = (code: string) =>
  code === "unexpected_error" || code === "service_unavailable";

function toOrder({ from, to, goods, weightKg }: Trip, ourRef?: string) {
  const toPoint = ({ address, lat, lng, phone, name, note }: Stop) => ({
    address: address.slice(0, MOST_LETTERS),
    latitude: String(lat),
    longitude: String(lng),
    contact_person: {
      // It wants 918880000001.
      phone: phone.replace(/\D/g, ""),
      name: name?.slice(0, MOST_LETTERS),
    },
    note: note || null,
    client_order_id: ourRef,
  });
  return {
    matter: goods,
    vehicle_type_id: MOTORBIKE,
    total_weight_kg: weightKg,
    // The shop pays the rider. An account that can't do this has to refuse the booking: it
    // would be paid with Ezyo's money. Our account for tests can't, and there it costs nothing.
    payment_method: borzo.isPractice() ? undefined : "cash",
    points: [{ ...toPoint(from), is_order_payment_here: true }, toPoint(to)],
  };
}

// Answers ---------------------------------------------------------------------

function toRide(order: BorzoOrder): Ride {
  const [shop, ...others] = order.points;
  const customer = others.find((point) => !point.is_return_point);
  const link = customer?.tracking_url;
  const { courier } = order;
  const status = toStatus(
    order.status,
    customer?.delivery?.status,
    Boolean(shop?.courier_visit_datetime),
  );
  const ref = String(order.order_id);
  if (status === "cancelled") {
    // Borzo goes on naming the full price, also when cancelling was free.
    return { ref, status, fee: null, rider: null, trackingUrl: null };
  }
  return {
    ref,
    status,
    fee: toPaise(order.payment_amount),
    rider: courier && {
      name: [courier.name, courier.surname].filter(Boolean).join(" "),
      phone: `+${courier.phone.replace(/\D/g, "")}`,
    },
    // The screens make a link of it.
    trackingUrl: link?.startsWith("https://") ? link : null,
  };
}

const BY_DELIVERY: Partial<Record<string, RideStatus>> = {
  courier_assigned: "rider_found",
  courier_departed: "rider_found",
  courier_at_pickup: "at_shop",
  parcel_picked_up: "picked_up",
  courier_arrived: "picked_up",
  finished: "delivered",
  // Nobody was there, and the rider tries again.
  reattempt_planned: "picked_up",
  reattempt_courier_assigned: "picked_up",
  reattempt_courier_departed: "picked_up",
  reattempt_courier_picked_up: "picked_up",
  reattempt_finished: "delivered",
  return_planned: "returning",
  return_courier_assigned: "returning",
  return_courier_departed: "returning",
  return_courier_picked_up: "returning",
  return_finished: "returned",
  canceled: "cancelled",
  deleted: "cancelled",
  invalid: "cancelled",
};

const BY_ORDER: Partial<Record<string, RideStatus>> = {
  new: "searching",
  available: "searching",
  // The rider cancelled, and Borzo looks for another one.
  reactivated: "searching",
  delayed: "searching",
  active: "rider_found",
  completed: "delivered",
  canceled: "cancelled",
  draft: "cancelled",
};

/** The delivery to the customer says more than the order, which covers the whole way. */
function toStatus(
  order: string,
  delivery: string | null | undefined,
  wasAtShop: boolean,
): RideStatus {
  const byOrder = BY_ORDER[order];
  if (byOrder === "cancelled") return byOrder;
  // "The courier is on the way", which can also be the way to the shop.
  const byDelivery =
    delivery === "active" && wasAtShop
      ? "picked_up"
      : BY_DELIVERY[delivery ?? ""];
  // The delivery can still name the rider who has just cancelled.
  const isBeforePickUp =
    byDelivery === "rider_found" || byDelivery === "at_shop";
  const status =
    byOrder === "searching" && isBeforePickUp
      ? byOrder
      : (byDelivery ?? byOrder);
  if (!status) {
    throw new PartnerSilent(`Borzo has a new status: ${order}, ${delivery}.`);
  }
  return status;
}

/** "170.50" becomes 17050. */
function toPaise(rupees: string | null): number {
  if (!/^\d+(\.\d{1,2})?$/.test(rupees ?? "")) {
    throw new PartnerSilent(`Borzo sent no price: ${rupees}.`);
  }
  return Math.round(Number(rupees) * 100);
}

// Refusals in words -----------------------------------------------------------

const OUT_OF_REACH =
  /invalid_region|different_regions|address_not_found|out_of_bounds|route_not_found/;

function refusal(errors: string[], details?: unknown): PartnerRefused {
  const codes = [...errors, ...flatten(details)];
  // Point 0 is the shop, and point 1 the customer. Both are named when no rider goes from
  // one to the other.
  const isOnlyAboutShop = (code: RegExp) =>
    codes
      .filter((one) => code.test(one))
      .every((one) => /^points\.0/.test(one));

  if (codes.some((code) => OUT_OF_REACH.test(code))) {
    return new PartnerRefused(
      isOnlyAboutShop(OUT_OF_REACH)
        ? "Riders don't come to the address of your shop."
        : "Riders don't go to this address. Deliver this order yourself.",
      codes,
    );
  }
  if (codes.some((code) => /invalid_phone/.test(code))) {
    return new PartnerRefused(
      isOnlyAboutShop(/invalid_phone/)
        ? "A rider needs an Indian phone number of your shop."
        : "A rider needs an Indian phone number of the customer.",
      codes,
    );
  }
  return new PartnerRefused(
    "Riders can't be booked at the moment. Deliver this order yourself, or try again later.",
    codes,
    true,
  );
}

/** Turns nested errors into lines such as "points.1.contact_person.phone: invalid_phone". */
function flatten(details: unknown, path: string[] = []): string[] {
  if (typeof details === "string") return [`${path.join(".")}: ${details}`];
  if (details === null || typeof details !== "object") return [];
  return Object.entries(details).flatMap(([name, value]) =>
    // The codes are in lists. Their place in the list means nothing.
    typeof value === "string" && Array.isArray(details)
      ? flatten(value, path)
      : flatten(value, [...path, name]),
  );
}
