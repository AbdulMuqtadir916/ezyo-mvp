import { getSupabase } from "@/lib/supabase/client";
import type { PaymentMethod } from "./quote";

export type OrderStatus =
  | "new"
  | "awaiting_customer"
  | "accepted"
  | "preparing"
  | "out_for_delivery"
  | "delivered"
  | "rejected"
  | "cancelled";

export type OrderSummary = {
  id: string;
  status: OrderStatus;
  /** Money is in paise. */
  grand_total: number;
  created_at: string;
  shop: { name: string };
};

export type Order = OrderSummary & {
  items_total: number;
  delivery_fee: number;
  payment_method: PaymentMethod;
  accept_deadline: string;
  delivery_address_snapshot: { label: string; address: string };
  shop: { name: string; upi_id: string | null; upi_qr_url: string | null };
  order_item: {
    id: string;
    name_snapshot: string;
    quantity: number | null;
    ordered_weight: number | null;
    line_total: number;
    /** Only for the unit. Null when the product is gone or hidden by now. */
    catalog_node: { product_details: { unit: string } | null } | null;
  }[];
};

const SUMMARY = "id, status, grand_total, created_at";
const MOST_ORDERS = 50;

/** Shop staff may read the orders of their shop too, so ask for the person's own. */
const ordersOf = (customerId: string, columns: string) =>
  getSupabase().from("order").select(columns).eq("customer_id", customerId);

/** The newest first. */
export async function loadOrders(customerId: string) {
  const { data } = await ordersOf(customerId, `${SUMMARY}, shop(name)`)
    .order("created_at", { ascending: false })
    .limit(MOST_ORDERS)
    .throwOnError();
  return data as unknown as OrderSummary[];
}

/** Null when this person has no such order. */
export async function loadOrder(customerId: string, id: string) {
  const { data } = await ordersOf(
    customerId,
    `${SUMMARY}, items_total, delivery_fee, payment_method, accept_deadline,
    delivery_address_snapshot, shop(name, upi_id, upi_qr_url),
    order_item(id, name_snapshot, quantity, ordered_weight, line_total,
      catalog_node(product_details(unit)))`,
  )
    .eq("id", id)
    .order("name_snapshot", { referencedTable: "order_item" })
    .maybeSingle()
    .throwOnError();
  return data as unknown as Order | null;
}

export const STATUS_TEXT: Record<OrderStatus, string> = {
  new: "Waiting for the shop",
  awaiting_customer: "Changed by the shop",
  accepted: "Accepted",
  preparing: "Being prepared",
  out_for_delivery: "On its way",
  delivered: "Delivered",
  rejected: "Not accepted",
  cancelled: "Cancelled",
};

/** Short enough to read out on the phone. */
export function orderNumber(id: string): string {
  return `#${id.slice(0, 6).toUpperCase()}`;
}

const time = new Intl.DateTimeFormat("en-IN", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});
const dayAndTime = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

export const formatTime = (at: string) => time.format(new Date(at));
export const formatDay = (at: string) => dayAndTime.format(new Date(at));
