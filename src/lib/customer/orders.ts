import {
  COMPLETED,
  PAYMENT_TEXT,
  type Order as ShopOrder,
  type OrderStatus,
} from "@/lib/shop/orders";
import { formatPaise } from "@/lib/money";
import { getSupabase } from "@/lib/supabase/client";
import { leftToPay, type Rider } from "./rider";

export type OrderSummary = Pick<
  ShopOrder,
  | "id"
  | "status"
  | "grand_total"
  | "created_at"
  | "accept_deadline"
  | "confirm_deadline"
> & { shop: { name: string } };

export type Order = Omit<
  ShopOrder,
  "customer" | "delivery_address_snapshot" | "rider_booking"
> & {
  /** Null for a pickup. */
  delivery_address_snapshot: { label: string; address: string } | null;
  shop: {
    name: string;
    address: string;
    lat: number;
    lng: number;
    /** An Indian number, such as +919876543210. */
    upi_phone: string | null;
    upi_id: string | null;
    upi_qr_url: string | null;
  };
  /** Null when no rider of a delivery partner was ever booked. */
  rider: Rider | null;
};

const SUMMARY =
  "id, status, grand_total, created_at, accept_deadline, confirm_deadline";
const MOST_ORDERS = 50;

/** Shop staff may read the orders of their shop too, so ask for the person's own. */
const ordersOf = (customerId: string, columns: string, count?: "exact") =>
  getSupabase()
    .from("order")
    .select(columns, { count })
    .eq("customer_id", customerId);

/** The newest first. */
export async function loadOrders(customerId: string, most = MOST_ORDERS) {
  const { data, count } = await ordersOf(
    customerId,
    `${SUMMARY}, shop(name)`,
    "exact",
  )
    .order("created_at", { ascending: false })
    .limit(most)
    .throwOnError();
  return {
    orders: data as unknown as OrderSummary[],
    /** Of all their orders, also the ones that are not in the list. */
    total: count ?? 0,
  };
}

/** Null when this person has no such order. */
export async function loadOrder(customerId: string, id: string) {
  const { data } = await ordersOf(
    customerId,
    `${SUMMARY}, fulfilment, items_total, delivery_fee, payment_method, payment_method_recorded,
    reject_reason, cancel_reason, cancelled_by, delivery_address_snapshot, rider,
    shop(name, address, lat, lng, upi_phone, upi_id, upi_qr_url),
    order_item(id, name_snapshot, quantity, ordered_weight, actual_weight, unit_price,
      line_total, removed_by_seller, catalog_node(product_details(unit)))`,
  )
    .eq("id", id)
    .order("name_snapshot", { referencedTable: "order_item" })
    .maybeSingle()
    .throwOnError();
  return data as unknown as Order | null;
}

/** For an order that the shop changed. */
export async function confirmOrder(id: string) {
  await getSupabase().rpc("confirm_order", { order_id: id }).throwOnError();
}

/** Until the shop accepts. Declines an order that the shop changed. */
export async function cancelOrder(id: string) {
  await getSupabase().rpc("cancel_my_order", { order_id: id }).throwOnError();
}

/** The customer has collected it from the shop. */
export async function markPickedUp(id: string) {
  await getSupabase().rpc("pick_up_my_order", { order_id: id }).throwOnError();
}

// In words -------------------------------------------------------------------

export const STATUS_TEXT: Record<OrderStatus, string> = {
  new: "Waiting for the shop",
  awaiting_customer: "The shop changed your order",
  accepted: "Accepted",
  preparing: "Being prepared",
  out_for_delivery: "On its way",
  delivered: "Delivered",
  ready_for_pickup: "Ready for pickup",
  picked_up: "Picked up",
  rejected: "Not accepted",
  cancelled: "Cancelled",
};

/** Why the customer will not get it. Null for an order that did not end that way. */
export function whyEnded(
  order: Pick<
    Order,
    "status" | "reject_reason" | "cancel_reason" | "cancelled_by"
  > & { confirm_deadline: string | null; shop: { name: string } },
): string | null {
  const { status, shop } = order;
  if (status === "rejected") {
    return `${shop.name} could not take it: ${order.reject_reason}`;
  }
  if (status !== "cancelled") return null;
  switch (order.cancelled_by) {
    case "customer":
      return "You cancelled this order.";
    case "staff":
      return `${shop.name} cancelled it: ${order.cancel_reason}`;
    default:
      return order.confirm_deadline
        ? "You did not confirm the changes in time."
        : `${shop.name} did not answer in time.`;
  }
}

/** Null when there is nothing to pay. */
export function paymentText(
  order: Pick<
    Order,
    | "status"
    | "fulfilment"
    | "payment_method"
    | "payment_method_recorded"
    | "grand_total"
    | "rider"
  >,
): string | null {
  if (order.status === "rejected" || order.status === "cancelled") return null;
  const left = leftToPay(order);
  const rest = left < order.grand_total ? `the last ${formatPaise(left)} ` : "";
  return COMPLETED.includes(order.status) || left === 0
    ? `Paid with ${PAYMENT_TEXT[order.payment_method_recorded ?? order.payment_method]}`
    : `Pay ${rest}with ${PAYMENT_TEXT[order.payment_method]} when ${order.fulfilment === "pickup" ? "you collect it" : "it arrives"}`;
}
