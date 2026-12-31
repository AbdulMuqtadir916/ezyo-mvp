import { formatPaise } from "@/lib/money";
import { FINISHED, type OrderStatus } from "@/lib/shop/orders";
import { riderFee, type RiderBooking } from "@/lib/shop/rides";

/** What the database tells a customer about the last rider of their order. */
export type Rider = Pick<RiderBooking, "status"> & {
  /** In paise: what the shop has got by UPI, as it confirmed when it booked the rider. */
  paid: number;
  /** What the customer pays the rider at the door. Null when the shop pays the rider. */
  fee: number | null;
  /** Only while the rider is on the way with the order, or to get it. */
  name?: string | null;
  phone?: string | null;
  tracking_url?: string | null;
};

type WithRider = {
  status: OrderStatus;
  grand_total: number;
  shop: { name: string };
  rider: Rider | null;
};

/** What the customer still has to pay the shop. */
export const leftToPay = ({
  grand_total,
  rider,
}: Pick<WithRider, "grand_total" | "rider">) =>
  Math.max(grand_total - (rider?.paid ?? 0), 0);

/** What the customer pays the rider for the delivery, or null. */
export const feeForRider = (rider: Rider | null) =>
  rider && rider.fee !== null
    ? riderFee({ ...rider, customer_pays: true })
    : null;

/** Null when there is nothing that the customer has to know. */
export function describeRider({ status, shop, rider }: WithRider) {
  if (!rider || FINISHED.includes(status)) return null;
  const fee = feeForRider(rider);
  const pay =
    fee === null ? "" : `Pay the rider ${formatPaise(fee)} at the door.`;
  const say = (title: string, text = pay) => ({ title, text });

  switch (rider.status) {
    case "requested":
    case "searching":
      // Perhaps nobody comes, and the shop brings it itself. Only the money matters now.
      return pay ? say(`${shop.name} is looking for a rider`) : null;
    case "rider_found":
      return say(`A rider is on the way to ${shop.name}`);
    case "at_shop":
      return say(`The rider is at ${shop.name}`);
    case "picked_up":
      return say("The rider is on the way to you");
    case "returning":
      return say(
        "The rider could not hand over your order",
        `It goes back to ${shop.name}.`,
      );
    case "returned":
      return say(
        `Your order is back at ${shop.name}`,
        "The rider could not hand it over.",
      );
    default:
      return null;
  }
}
