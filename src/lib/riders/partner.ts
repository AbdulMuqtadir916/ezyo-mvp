/**
 * What Ezyo knows about a delivery partner. Orders and screens use only this, so that another
 * partner fits in without changing them. Money is in paise.
 *
 * A new partner needs: a file next to this one that does what RiderPartner says, a line in
 * partners.ts, and a migration that adds its switch "riders_<id>" to app_setting.
 */

/** What the Super Admin sees of a partner before switching it on. */
export type PartnerState = {
  id: string;
  name: string;
  paid_by: PaidBy;
  is_set_up: boolean;
  is_practice: boolean;
};

/** One end of the way. */
export type Stop = {
  address: string;
  lat: number;
  lng: number;
  /** With the country code, such as +919876543210. */
  phone: string;
  name?: string;
  /** Helps to find the door, such as a landmark. */
  note?: string | null;
};

export type Trip = {
  from: Stop;
  to: Stop;
  /** In a word, such as "Groceries". */
  goods: string;
  /** What the goods cost. */
  value: number;
  weightKg: number;
};

/** The shop pays in cash at the pick-up, or the customer at the door. Never Ezyo. */
export type PaidBy = "shop" | "customer";

/** What one partner wants for a ride at this moment. */
export type RideOffer = {
  partner: string;
  name: string;
  paid_by: PaidBy;
  fee: number;
  /** Then no rider comes. */
  is_practice: boolean;
};

export type RideStatus =
  | "searching"
  | "rider_found"
  | "at_shop"
  | "picked_up"
  | "delivered"
  | "returning"
  | "returned"
  | "cancelled";

/** A booking, as the partner sees it. */
export type Ride = {
  /** The number the partner gave it. */
  ref: string;
  status: RideStatus;
  /**
   * All it costs so far, also waiting and the way back. Null when it is cancelled, and when the
   * partner names no other price than the one before the booking.
   */
  fee: number | null;
  rider: { name: string; phone: string } | null;
  /** Where the customer can follow the rider. */
  trackingUrl: string | null;
};

export type RiderPartner = {
  /** As shops know it. */
  name: string;
  paidBy: PaidBy;
  /** Whether the server has what it needs to log in there. */
  isSetUp: () => boolean;
  /** Then no rider comes, and nothing costs money. */
  isPractice: () => boolean;
  /** What the rider gets, if the shop books at this moment. */
  price: (trip: Trip) => Promise<number>;
  /** Our own number goes along, so that a booking can be found when its answer got lost. */
  book: (trip: Trip, ourRef: string) => Promise<Ride>;
  /** The booking with our number, among those made since then. */
  find: (ourRef: string, since: Date) => Promise<Ride | null>;
  /** One that can't be read is a problem of its own, and the others still come. */
  look: (refs: string[]) => Promise<{ rides: Ride[]; problems: unknown[] }>;
  /**
   * The ride as it is after trying: it can be too late. Once a rider has accepted, it can
   * cost something.
   */
  cancel: (ref: string) => Promise<Ride>;
  /**
   * The booking that a message is about, or null when the message is not from this partner. It
   * only tells us to look: messages can come late, twice or in the wrong order.
   */
  readMessage: (
    body: string,
    headers: Headers,
  ) => { ref: string | null } | null;
};

/**
 * The partner said no. The message is for the seller. What is wrong on our side, such as a
 * key that is no longer valid, is for us to look at.
 */
export class PartnerRefused extends Error {
  constructor(
    message: string,
    /** The partner's own words, for our error reports. */
    readonly codes: string[],
    readonly isOurFault = false,
  ) {
    super(message);
    this.name = "PartnerRefused";
  }
}

/** No answer, or one we can't read. A booking may have been made all the same. */
export class PartnerSilent extends Error {
  constructor(reason: string, options?: ErrorOptions) {
    super(reason, options);
    this.name = "PartnerSilent";
  }
}
