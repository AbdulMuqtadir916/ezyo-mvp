import { askServer } from "@/lib/ask-server";
import { formatPaise } from "@/lib/money";
import type { RideOffer, RideStatus } from "@/lib/riders/partner";
import { getSupabase } from "@/lib/supabase/client";
import { isEstimate, minutesLeft, type Order } from "./orders";

/** A rider that the shop has booked for an order. */
export type RiderBooking = {
  /** "requested" until the delivery partner has answered for the first time. */
  status: "requested" | "no_rider" | RideStatus;
  /** The number at the partner. Null when it never got the booking. */
  partner_ref: string | null;
  /** In paise: the price that the shop agreed to, and what the partner asks for by now. */
  quoted_fee: number;
  fee: number | null;
  /** The customer pays the rider at the door, and not the shop at the pick-up. */
  customer_pays: boolean;
  /** The delivery fee that came off the order for it. Without a rider it is back on. */
  waived_fee: number;
  /** The total that the shop has confirmed as paid by UPI when it booked. */
  paid: number;
  rider_name: string | null;
  rider_phone: string | null;
  tracking_url: string | null;
  /** How long the partner looks for a rider. */
  search_deadline: string;
  cancel_asked_at: string | null;
  finished_at: string | null;
};

export const RIDE_COLUMNS = `status, partner_ref, quoted_fee, fee, customer_pays, waived_fee, paid,
  rider_name, rider_phone, tracking_url, search_deadline, cancel_asked_at, finished_at`;

// Requests -------------------------------------------------------------------

/** What a rider costs at this moment, from every delivery partner that Ezyo has switched on. */
export async function loadRideOffers(orderId: string, weightKg: number) {
  const { offers } = (await askServer("/api/riders/price", {
    order_id: orderId,
    weight_kg: weightKg,
  })) as { offers: RideOffer[] };
  return offers;
}

/**
 * Books the offer that the seller has seen, for an order whose customer has paid this much. A
 * rider who costs more by now is not booked.
 */
export const bookRide = (
  orderId: string,
  weightKg: number,
  { partner, fee }: Pick<RideOffer, "partner" | "fee">,
  paid: number,
) =>
  askServer("/api/riders", {
    order_id: orderId,
    weight_kg: weightKg,
    partner,
    fee,
    paid,
  });

export const cancelRide = (orderId: string) =>
  getSupabase().rpc("cancel_rider", { order_id: orderId }).throwOnError();

// In words -------------------------------------------------------------------

/** What fits on a motorbike. */
export const HEAVIEST_KG = 20;

/** In whole kilos: what the scale said, and 5 when that is less. Most orders weigh no more. */
export function guessWeight({ order_item }: Pick<Order, "order_item">) {
  const weighed = order_item
    .filter((line) => !line.removed_by_seller)
    .reduce((sum, line) => sum + (line.actual_weight ?? 0), 0);
  return Math.min(Math.max(Math.ceil(weighed), 5), HEAVIEST_KG);
}

/** Why the shop can't book a rider for this order yet, or at all. */
export function whyNoRider(
  order: Pick<Order, "status" | "payment_method" | "order_item">,
) {
  if (order.payment_method === "cash") {
    return "The customer pays in cash, so deliver this order yourself.";
  }
  return isEstimate(order)
    ? "Enter the weights first. The customer can pay then, and you can book a rider."
    : null;
}

/**
 * The last ride of an order, as long as it says something about the order. One that did not
 * happen only matters until the shop has found another way.
 */
export function rideOf(order: Pick<Order, "status" | "rider_booking">) {
  const ride = order.rider_booking.at(0);
  if (!ride) return null;
  if (ride.status !== "cancelled" && ride.status !== "no_rider") return ride;
  const isInShop = order.status === "accepted" || order.status === "preparing";
  // A shop that has cancelled the rider itself knows about it.
  const isNews = ride.status === "no_rider" || ride.cancel_asked_at === null;
  return isInShop && isNews ? ride : null;
}

/** A rider has brought it back. The shop can deliver it itself, or cancel it. */
export const isBack = (order: Pick<Order, "status" | "rider_booking">) =>
  order.status === "out_for_delivery" &&
  order.rider_booking.at(0)?.status === "returned";

export const isOpen = (ride: RiderBooking | null) =>
  ride !== null && ride.finished_at === null;

const BEFORE_PICK_UP: RiderBooking["status"][] = [
  "requested",
  "searching",
  "rider_found",
  "at_shop",
];

export const isCancelling = (ride: RiderBooking) =>
  isOpen(ride) &&
  ride.cancel_asked_at !== null &&
  BEFORE_PICK_UP.includes(ride.status);

/** Until the rider has the goods. */
export const canCancel = (ride: RiderBooking) =>
  isOpen(ride) &&
  ride.cancel_asked_at === null &&
  BEFORE_PICK_UP.includes(ride.status);

/** A rider has accepted. From then on, cancelling can cost something. */
export const hasRider = (ride: RiderBooking) =>
  ride.status === "rider_found" || ride.status === "at_shop";

const WITHOUT_RIDER: RiderBooking["status"][] = [
  "no_rider",
  "cancelled",
  "returned",
];

/** What the customer pays the rider in place of the delivery fee, or null. */
export const riderFee = (
  ride:
    | (Pick<RiderBooking, "status" | "customer_pays" | "fee"> & {
        quoted_fee?: number;
      })
    | undefined,
) =>
  ride?.customer_pays && !WITHOUT_RIDER.includes(ride.status)
    ? (ride.fee ?? ride.quoted_fee ?? null)
    : null;

/** How the ride is doing, and what the shop can do about it until the order is over. */
export function describeRide(ride: RiderBooking, now: number, isOver = false) {
  const say = (title: string, ...text: string[]) => ({
    title,
    text: text.filter(Boolean).join(" "),
  });
  const again = [
    "Book again, or deliver this order yourself.",
    ride.waived_fee > 0
      ? `Your delivery fee of ${formatPaise(ride.waived_fee)} is back on the order, and the customer still has to pay it.`
      : "",
  ];
  const isPaidByShop = !ride.customer_pays;
  const cash = formatPaise(ride.fee ?? ride.quoted_fee);
  const atTheDoor = `The customer pays the rider ${cash} at the door.`;
  if (isCancelling(ride)) {
    return say("Cancelling the rider", "This can take a minute.");
  }

  switch (ride.status) {
    case "requested":
      return say("Booking a rider", "This can take a minute.");
    case "searching": {
      const left = minutesLeft(ride.search_deadline, now);
      return say(
        "Looking for a rider",
        left > 0
          ? `If nobody accepts in the next ${left} min, you can book again or deliver it yourself.`
          : "Nobody has accepted so far. We stop looking in a moment.",
      );
    }
    case "rider_found":
      return say(
        "The rider is on the way to you",
        isPaidByShop
          ? `Have the order and ${cash} in cash ready. Long waiting costs extra.`
          : `Have the order ready. ${atTheDoor}`,
      );
    case "at_shop":
      return say(
        "The rider is at your shop",
        isPaidByShop
          ? `Hand over the order and ${cash} in cash.`
          : `Hand over the order. ${atTheDoor}`,
      );
    case "picked_up":
      return say(
        "The rider is on the way to the customer",
        isPaidByShop ? "" : atTheDoor,
        "The order is marked as delivered by itself.",
      );
    case "delivered":
      return say(
        "Delivered by a rider",
        isPaidByShop
          ? `The rider cost ${cash}.`
          : `The customer paid the rider ${cash}.`,
      );
    case "returning":
      return say(
        "The rider brings the order back",
        "The customer did not take it. The way back can cost extra.",
      );
    case "returned":
      return say(
        isOver
          ? "The rider brought the order back"
          : "The order is back in your shop",
        isOver
          ? ""
          : "Call the customer. Then deliver it yourself, or cancel the order.",
        isPaidByShop ? `The rider cost ${cash} in all.` : "",
      );
    case "no_rider":
      return say("No rider found", ...again);
    case "cancelled":
      return ride.partner_ref === null
        ? say("The rider could not be booked", ...again)
        : say("The rider was cancelled", ...again);
  }
}
