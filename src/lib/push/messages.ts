import type { Order, OrderStatus } from "@/lib/shop/orders";
import { formatPaise } from "@/lib/money";
import type { RiderBooking } from "@/lib/shop/rides";

/** What push_for_event returns. */
export type PushEvent = {
  order_id: string;
  from_status: OrderStatus | null;
  to_status: OrderStatus;
  cancelled_by: Order["cancelled_by"];
  /** The customer did it, and not the shop or the timer. */
  by_customer: boolean;
  reason: string | null;
  grand_total: number;
  shop_name: string;
  customer_tokens: string[];
  shop_tokens: string[];
};

/** What a text says something about. */
export type Change = Omit<PushEvent, "customer_tokens" | "shop_tokens">;

type Text = { title: string; body: string };

/** Kept short, and without names or addresses: anyone can read a locked phone. */
export function customerText(event: Change): Text | null {
  const { shop_name: shop, to_status, cancelled_by } = event;
  const total = formatPaise(event.grand_total);
  switch (to_status) {
    case "new":
      return null;
    case "awaiting_customer":
      return {
        title: `${shop} changed your order`,
        body: `Something is not available. Confirm the new total of ${total}, or it will be cancelled.`,
      };
    case "accepted":
      // The customer has just confirmed it, and knows.
      return event.from_status === "awaiting_customer"
        ? null
        : {
            title: "Order accepted",
            body: `${shop} accepted it. Total ${total}.`,
          };
    case "preparing":
      return {
        title: "Being prepared",
        body: `${shop} is preparing your order.`,
      };
    case "out_for_delivery":
      return {
        title: "On its way",
        body: `Your order from ${shop} is coming. Total ${total}.`,
      };
    case "delivered":
      return {
        title: "Delivered",
        body: `Your order from ${shop} was delivered.`,
      };
    case "ready_for_pickup":
      return {
        title: "Ready for pickup",
        body: `You can collect your order at ${shop}. Total ${total}.`,
      };
    case "picked_up":
      return event.by_customer
        ? null
        : {
            title: "Picked up",
            body: `${shop} marked your order as picked up.`,
          };
    case "rejected":
      return {
        title: `${shop} can't take your order`,
        body: event.reason ?? "",
      };
    case "cancelled":
      return cancelled_by === "customer"
        ? null
        : {
            title:
              cancelled_by === "staff"
                ? `${shop} cancelled your order`
                : `Your order from ${shop} was cancelled`,
            body: event.reason ?? "",
          };
  }
}

/** The shop hears about new orders, and about what it did not do itself. */
export function shopText(event: Change): Text | null {
  const total = formatPaise(event.grand_total);
  switch (event.to_status) {
    case "new":
      return { title: "New order", body: `${total}. Open it to accept.` };
    case "accepted":
      return event.from_status === "awaiting_customer"
        ? {
            title: "The customer confirmed",
            body: `The new total is ${total}.`,
          }
        : null;
    case "picked_up":
      return event.by_customer
        ? {
            title: "Picked up",
            body: `The customer collected the order of ${total}.`,
          }
        : null;
    case "cancelled":
      if (event.cancelled_by === "customer") {
        return { title: "The customer cancelled", body: `Order of ${total}.` };
      }
      return event.cancelled_by === "system"
        ? {
            title: "Order cancelled",
            body: `${total}. ${event.reason ?? ""}`.trim(),
          }
        : null;
    default:
      return null;
  }
}

export type Alert = Text & {
  tokens: string[];
  url: string;
  tag: string;
  /**
   * When an open page of Ezyo has a pop-up for it, so there it needs no notification: "yes"
   * for a new order of a shop, and for a customer the id of the change.
   */
  popUp?: string;
};

/** The alerts of one order_event. Sides without a phone are left out. */
export function alertsFor(eventId: string, event: PushEvent): Alert[] {
  const id = event.order_id;
  return [
    {
      text: customerText(event),
      tokens: event.customer_tokens,
      url: `/orders/${id}`,
      tag: `order-${id}`,
      popUp: eventId,
    },
    {
      text: shopText(event),
      tokens: event.shop_tokens,
      url: `/shop?order=${id}`,
      tag: `shop-order-${id}`,
      popUp: event.to_status === "new" ? "yes" : undefined,
    },
  ].flatMap(({ text, ...alert }) =>
    text && alert.tokens.length > 0 ? [{ ...text, ...alert }] : [],
  );
}

/** What save_ride returns when the shop has to know something about a booked rider at once. */
export type RideNews = {
  order_id: string;
  status: Extract<
    RiderBooking["status"],
    "at_shop" | "no_rider" | "cancelled" | "returning"
  >;
  tokens: string[];
};

const RIDE_TEXTS: Record<RideNews["status"], Text> = {
  at_shop: {
    title: "The rider is at your shop",
    body: "Hand over the order. Long waiting can cost extra.",
  },
  no_rider: {
    title: "No rider found",
    body: "Book again, or deliver the order yourself.",
  },
  cancelled: {
    title: "The rider was cancelled",
    body: "Book again, or deliver the order yourself.",
  },
  returning: {
    title: "The order comes back",
    body: "The customer did not take it. The rider brings it to your shop.",
  },
};

/** It takes the place of an earlier alert about the same order. */
export const rideAlert = ({ order_id, status, tokens }: RideNews): Alert => ({
  ...RIDE_TEXTS[status],
  tokens,
  url: `/shop?order=${order_id}`,
  tag: `shop-order-${order_id}`,
});
