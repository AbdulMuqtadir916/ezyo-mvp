import "server-only";
import * as Sentry from "@sentry/nextjs";
import type { SupabaseClient } from "@supabase/supabase-js";
import { rideAlert, type RideNews } from "@/lib/push/messages";
import { sendAlerts } from "@/lib/push/send-alerts";
import { getAdminSupabase } from "@/lib/supabase/admin";
import {
  PartnerRefused,
  type Ride,
  type RideOffer,
  type RiderPartner,
  type Trip,
} from "./partner";
import { PARTNERS, type PartnerId } from "./partners";

/** After this time, a booking that the partner doesn't have has never reached it. */
const LOST_AFTER_MS = 2 * 60_000;

/** Since the seller saw the price, it went up. */
export class PriceRose extends Error {}

/**
 * What a rider costs at this moment, from every partner that is switched on. One that can't
 * take this order is left out. When none can, it says why.
 */
export async function offerRides(
  person: SupabaseClient,
  orderId: string,
  weightKg: number,
): Promise<RideOffer[]> {
  const { trip, partners } = await loadTrip(person, orderId, weightKg);
  const answers = await Promise.allSettled(
    partners.map(async (id) => {
      const { name, paidBy, price, isPractice } = PARTNERS[id];
      return {
        partner: id,
        name,
        paid_by: paidBy,
        fee: await price(trip),
        is_practice: isPractice(),
      };
    }),
  );
  const offers = answers.flatMap((answer) =>
    answer.status === "fulfilled" ? [answer.value] : [],
  );
  const failures = reasons(answers);
  if (offers.length === 0) throw failures[0];
  for (const failure of failures) {
    const isExpected = failure instanceof PartnerRefused && !failure.isOurFault;
    if (!isExpected) Sentry.captureException(failure);
  }
  return offers;
}

type Booking = {
  orderId: string;
  weightKg: number;
  partner: PartnerId;
  /** In paise: the price that the seller has seen, and the total that the customer has paid. */
  fee: number;
  paid: number;
};

/** Books a rider, for at most the fee that the seller has seen. */
export async function bookRide(
  person: SupabaseClient,
  { orderId, weightKg, partner: id, fee: seenFee, paid }: Booking,
) {
  const partner = PARTNERS[id];
  const { trip, bookedBy } = await loadTrip(person, orderId, weightKg);
  const fee = await partner.price(trip);
  if (fee > seenFee) throw new PriceRose();

  // Saved before the partner hears of it. If its answer gets lost, checkRides finds the ride.
  const { data: bookingId } = await getAdminSupabase()
    .rpc("request_rider", {
      order_id: orderId,
      booked_by: bookedBy,
      partner: id,
      weight_kg: weightKg,
      quoted_fee: fee,
      customer_pays: partner.paidBy === "customer",
      paid,
    })
    .throwOnError();
  const askedAt = new Date();
  try {
    await save(bookingId, askedAt, await partner.book(trip, toRef(bookingId)));
  } catch (error) {
    if (error instanceof PartnerRefused) {
      await save(bookingId, askedAt, null);
      throw error;
    }
    Sentry.captureException(error);
  }
}

type OpenRide = {
  id: string;
  partner: PartnerId;
  /** Null until the partner has said that it has the booking. */
  partner_ref: string | null;
  requested_at: string;
  /** No rider was found in time. */
  is_late: boolean;
  is_cancel_asked: boolean;
};

/**
 * Asks the partners how the open rides are doing, or one partner about one ride. It cancels
 * those that nobody waits for any more, and tells the shop what it has to know at once.
 */
export async function checkRides(only?: { partner: PartnerId; ref: string }) {
  const { data } = await getAdminSupabase()
    .rpc("open_rides", {
      only_partner: only?.partner ?? null,
      only_ref: only?.ref ?? null,
    })
    .throwOnError();
  const byPartner = Object.groupBy(
    data as OpenRide[],
    ({ partner }) => partner,
  );
  // Each on its own: a partner that does not answer is no trouble for the others.
  const results = await Promise.allSettled(
    Object.entries(byPartner).map(([id, open]) =>
      checkPartner(PARTNERS[id as PartnerId], open),
    ),
  );
  const [failure, ...others] = reasons(results);
  others.forEach((other) => Sentry.captureException(other));
  // The partner sends its message again when we answer with an error.
  if (failure) throw failure;
}

async function checkPartner(partner: RiderPartner, open: OpenRide[]) {
  const startedAt = new Date();
  const { rides, problems } = await partner.look(
    open.flatMap(({ partner_ref }) => partner_ref ?? []),
  );

  // Each on its own: trouble with one ride is no trouble for the others.
  const results = await Promise.allSettled(
    open.map(async (booking) => {
      const requestedAt = new Date(booking.requested_at);
      let askedAt = startedAt;
      let ride = booking.partner_ref
        ? rides.find(({ ref }) => ref === booking.partner_ref)
        : await partner.find(toRef(booking.id), requestedAt);
      if (!ride) {
        const age = startedAt.getTime() - requestedAt.getTime();
        if (!booking.partner_ref && age > LOST_AFTER_MS) {
          await tell(await save(booking.id, askedAt, null));
        }
        return;
      }
      if (isUnwanted(booking, ride)) {
        askedAt = new Date();
        ride = await partner.cancel(ride.ref);
      }
      await tell(await save(booking.id, askedAt, ride));
    }),
  );
  for (const problem of [...problems, ...reasons(results)]) {
    Sentry.captureException(problem);
  }
}

/** An alert on the phones of the shop. A seller who books sees the answer on the screen. */
const tell = (news: RideNews | null) =>
  news &&
  sendAlerts([rideAlert(news)].filter(({ tokens }) => tokens.length > 0));

const reasons = (results: PromiseSettledResult<unknown>[]): unknown[] =>
  results.flatMap((result) =>
    result.status === "rejected" ? [result.reason] : [],
  );

/** And it is not too late to cancel it. */
function isUnwanted(booking: OpenRide, { status }: Ride) {
  if (status === "searching") return booking.is_cancel_asked || booking.is_late;
  return (
    booking.is_cancel_asked &&
    (status === "rider_found" || status === "at_shop")
  );
}

/** The database checks that this person may book a rider for this order. */
async function loadTrip(
  person: SupabaseClient,
  orderId: string,
  weightKg: number,
) {
  const { data } = await person
    .rpc("rider_trip", { order_id: orderId })
    .throwOnError();
  const { booked_by, partners, ...way } = data as Omit<Trip, "weightKg"> & {
    booked_by: string;
    /** Those that are switched on. */
    partners: PartnerId[];
  };
  return { trip: { ...way, weightKg }, bookedBy: booked_by, partners };
}

/** Our number at the partner. Borzo takes at most 32 letters. */
const toRef = (bookingId: string) => bookingId.replaceAll("-", "");

/** Saves what the partner said, or null when it has no such booking. */
async function save(bookingId: string, askedAt: Date, ride: Ride | null) {
  const { data } = await getAdminSupabase()
    .rpc("save_ride", {
      booking_id: bookingId,
      asked_at: askedAt.toISOString(),
      partner_ref: ride?.ref ?? null,
      status: ride?.status ?? "cancelled",
      fee: ride?.fee ?? null,
      rider_name: ride?.rider?.name ?? null,
      rider_phone: ride?.rider?.phone ?? null,
      tracking_url: ride?.trackingUrl ?? null,
    })
    .throwOnError();
  return data as RideNews | null;
}
