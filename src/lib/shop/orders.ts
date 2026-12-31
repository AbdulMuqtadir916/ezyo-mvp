import { isId } from "@/lib/customer/browse";
import { weightPrice } from "@/lib/customer/weight";
import { addDays, dayInIndia } from "@/lib/dates";
import { formatPaise } from "@/lib/money";
import { getSupabase } from "@/lib/supabase/client";
import { RIDE_COLUMNS, type RiderBooking } from "./rides";

export type OrderStatus =
  | "new"
  | "awaiting_customer"
  | "accepted"
  | "preparing"
  | "out_for_delivery"
  | "delivered"
  | "ready_for_pickup"
  | "picked_up"
  | "rejected"
  | "cancelled";

export type PaymentMethod = "cash" | "upi";

/** Who brings it: the shop, or the customer collects it. */
export type Fulfilment = "delivery" | "pickup";

export type OrderLine = {
  id: string;
  name_snapshot: string;
  /** Either a count or a weight. */
  quantity: number | null;
  ordered_weight: number | null;
  /** What the scale said. Null until someone enters it. */
  actual_weight: number | null;
  /** Money is in paise. */
  unit_price: number;
  line_total: number;
  removed_by_seller: boolean;
  /** Only for the unit. Null when the product is gone by now. */
  catalog_node: { product_details: { unit: string } | null } | null;
};

export type Order = {
  id: string;
  status: OrderStatus;
  fulfilment: Fulfilment;
  items_total: number;
  delivery_fee: number;
  grand_total: number;
  /** What the customer chose at checkout. */
  payment_method: PaymentMethod;
  /** What the customer paid with. Null until it is delivered or picked up. */
  payment_method_recorded: PaymentMethod | null;
  reject_reason: string | null;
  cancel_reason: string | null;
  cancelled_by: "customer" | "staff" | "system" | null;
  created_at: string;
  accept_deadline: string;
  confirm_deadline: string | null;
  /** Null for a pickup: the shop does not need it. */
  delivery_address_snapshot: {
    address: string;
    landmark: string | null;
    lat: number;
    lng: number;
  } | null;
  customer: { name: string | null; phone: string };
  order_item: OrderLine[];
  /** Only the last one. */
  rider_booking: RiderBooking[];
};

/** Weights by the id of their line. */
export type Weights = Record<string, number>;

/** The order reached the customer. */
export const COMPLETED: OrderStatus[] = ["delivered", "picked_up"];
export const FINISHED: OrderStatus[] = [...COMPLETED, "rejected", "cancelled"];
const MOST_FINISHED = 20;
const IN_THE_SHOP: OrderStatus[] = [
  "new",
  "awaiting_customer",
  "accepted",
  "preparing",
];

const COLUMNS = `id, status, fulfilment, items_total, delivery_fee, grand_total, payment_method,
  payment_method_recorded, reject_reason, cancel_reason, cancelled_by, created_at,
  accept_deadline, confirm_deadline, delivery_address_snapshot,
  customer:profiles!customer_id(name, phone),
  order_item(id, name_snapshot, quantity, ordered_weight, actual_weight, unit_price,
    line_total, removed_by_seller, catalog_node(product_details(unit))),
  rider_booking(${RIDE_COLUMNS})`;

/**
 * Open orders with the oldest first, and the latest finished ones. The one that is opened
 * comes on its own, because an order that took long is not among the latest any more.
 */
export async function loadOrders(shopId: string, openedId: string | null) {
  // In one request. With one for each list, an order that ends between them could be in both
  // lists or in none.
  const { data } = await getSupabase()
    .from("shop")
    .select(
      `has_riders,
      open:order(${COLUMNS}), finished:order(${COLUMNS}), opened:order(${COLUMNS})`,
    )
    .eq("id", shopId)
    .not("open.status", "in", `(${FINISHED.join()})`)
    .order("created_at", { referencedTable: "open" })
    .order("name_snapshot", { referencedTable: "open.order_item" })
    .order("created_at", {
      referencedTable: "open.rider_booking",
      ascending: false,
    })
    .limit(1, { referencedTable: "open.rider_booking" })
    .in("finished.status", FINISHED)
    .order("created_at", { referencedTable: "finished", ascending: false })
    .order("name_snapshot", { referencedTable: "finished.order_item" })
    .order("created_at", {
      referencedTable: "finished.rider_booking",
      ascending: false,
    })
    .limit(1, { referencedTable: "finished.rider_booking" })
    .limit(MOST_FINISHED, { referencedTable: "finished" })
    .in("opened.id", openedId && isId(openedId) ? [openedId] : [])
    .order("name_snapshot", { referencedTable: "opened.order_item" })
    .order("created_at", {
      referencedTable: "opened.rider_booking",
      ascending: false,
    })
    .limit(1, { referencedTable: "opened.rider_booking" })
    .single()
    .throwOnError();
  const { has_riders, open, finished, opened } = data as unknown as Record<
    "open" | "finished" | "opened",
    Order[]
  > & { has_riders: boolean };
  return {
    open,
    finished,
    opened,
    openedId,
    /** Ezyo switches riders on for a shop, and each delivery partner. */
    canBookRiders: has_riders,
  };
}

/** An order that waits for an answer of the shop. */
export type WaitingOrder = Pick<
  Order,
  "id" | "status" | "grand_total" | "accept_deadline" | "confirm_deadline"
> & { order_item: { id: string }[] };

/** The one with the least time left first. */
export async function loadWaiting(shopId: string): Promise<WaitingOrder[]> {
  const { data } = await getSupabase()
    .from("order")
    .select(
      "id, status, grand_total, accept_deadline, confirm_deadline, order_item(id)",
    )
    .eq("shop_id", shopId)
    .eq("status", "new")
    .order("accept_deadline")
    .throwOnError();
  return data;
}

/** One database function call. It throws what the seller should read. */
const call = (name: string, details: Record<string, unknown>) =>
  getSupabase().rpc(name, details).throwOnError();

export const acceptOrder = (id: string, weights: Weights) =>
  call("accept_order", { order_id: id, weights });

export const rejectOrder = (id: string, reason: string) =>
  call("reject_order", { order_id: id, reason });

/** For an order that is accepted already. */
export const saveWeights = (id: string, weights: Weights) =>
  call("set_weights", { order_id: id, weights });

/** The customer then has to confirm what is left. */
export const removeItems = (
  id: string,
  itemIds: string[],
  alsoOutOfStock: boolean,
  weights: Weights,
) =>
  call("remove_items", {
    order_id: id,
    item_ids: itemIds,
    also_out_of_stock: alsoOutOfStock,
    weights,
  });

export const moveOn = (
  id: string,
  status: "preparing" | "out_for_delivery" | "ready_for_pickup",
) => call("set_order_status", { order_id: id, status });

/** The last step. For a pickup, doing it again corrects how the customer paid. */
export const complete = (
  { id, fulfilment }: Pick<Order, "id" | "fulfilment">,
  paidWith: PaymentMethod,
) =>
  call("set_order_status", {
    order_id: id,
    status: fulfilment === "pickup" ? "picked_up" : "delivered",
    payment_method: paidWith,
  });

/** For an order that is accepted already. A new one is rejected. */
export const cancelOrder = (id: string, reason: string) =>
  call("cancel_order", { order_id: id, reason });

// In words -------------------------------------------------------------------

export const STATUS_TEXT: Record<OrderStatus, string> = {
  new: "New",
  awaiting_customer: "Waiting for the customer",
  accepted: "Accepted",
  preparing: "Preparing",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  ready_for_pickup: "Ready for pickup",
  picked_up: "Picked up",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

/** The Badge that goes with it, for the shop and for the customer. */
export function badgeOf(status: OrderStatus) {
  if (status === "new" || status === "awaiting_customer") return "waiting";
  if (status === "rejected" || status === "cancelled") return "ended";
  return "going";
}

export const PAYMENT_TEXT: Record<PaymentMethod, string> = {
  cash: "Cash",
  upi: "UPI",
};

/** Short enough to read out on the phone. */
export function orderNumber(id: string): string {
  return `#${id.slice(0, 6).toUpperCase()}`;
}

const dayAndTime = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

const time = new Intl.DateTimeFormat("en-IN", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

export const formatTime = (at: string) => time.format(new Date(at));

/** "25 Dec, 5:10 pm". With the time it is now, also "Today, 5:10 pm" and "Yesterday, …". */
export function formatDay(at: string, now?: number) {
  if (now !== undefined) {
    const day = dayInIndia(Date.parse(at));
    const today = dayInIndia(now);
    if (day === today) return `Today, ${formatTime(at)}`;
    if (day === addDays(today, -1)) return `Yesterday, ${formatTime(at)}`;
  }
  return dayAndTime.format(new Date(at));
}

const TIME_IS_UP = "Time is up";

/**
 * Whole minutes, or 0 when the time is up. To the nearest one: "now" can be some seconds
 * behind, and rounded up, a time of 15 minutes would start with 16.
 */
export function minutesLeft(deadline: string, now: number) {
  const left = Date.parse(deadline) - now;
  return left > 0 ? Math.max(1, Math.round(left / 60_000)) : 0;
}

/** Until the order is cancelled by itself. Null when no time is running. */
export function timeLeft(
  order: Pick<Order, "status" | "accept_deadline" | "confirm_deadline">,
  now: number,
): string | null {
  const deadline =
    order.status === "new"
      ? order.accept_deadline
      : order.status === "awaiting_customer"
        ? order.confirm_deadline
        : null;
  if (!deadline) return null;
  const left = minutesLeft(deadline, now);
  return left > 0 ? `${left} min left` : TIME_IS_UP;
}

/** What the pop-up says about the orders that wait. There is at least one. */
export function announce(waiting: WaitingOrder[], now: number) {
  const [first, ...others] = waiting;
  const left = timeLeft(first, now);
  const isUp = left === TIME_IS_UP;
  if (others.length > 0) {
    return {
      title: `${waiting.length} new orders`,
      left: isUp ? left : `${left} to accept the first`,
      button: "View orders",
      href: "/shop",
    };
  }
  const items = first.order_item.length;
  return {
    title: "New order",
    text: `${formatPaise(first.grand_total)}, ${items} ${items === 1 ? "item" : "items"}`,
    left: isUp ? left : `${left} to accept`,
    button: "View order",
    href: `/shop?order=${first.id}`,
  };
}

/** Why an order ended before the customer got it. */
export function whyEnded(order: Order): string | null {
  return order.cancelled_by === "customer"
    ? "By the customer"
    : (order.reject_reason ?? order.cancel_reason);
}

/** Opens the way to a pin in Google Maps. */
export function directionsHref({ lat, lng }: { lat: number; lng: number }) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

// Weights --------------------------------------------------------------------

/** "0.75 kg", or only "0.75" when the product is gone. */
export function withUnit(line: OrderLine, weight: number): string {
  return `${weight} ${line.catalog_node?.product_details?.unit ?? ""}`.trim();
}

/** How much of it: "× 2" or "0.75 kg". What the scale said counts more than what was ordered. */
export function amountOf(line: OrderLine): string {
  return line.ordered_weight === null
    ? `× ${line.quantity}`
    : withUnit(line, line.actual_weight ?? line.ordered_weight);
}

/** What the seller may enter: at most 10% above or below, in whole grams or millilitres. */
export function weightRange(ordered: number): { min: number; max: number } {
  const thousandths = Math.round(ordered * 1000);
  return {
    min: Math.ceil((thousandths * 9) / 10) / 1000,
    max: Math.floor((thousandths * 11) / 10) / 1000,
  };
}

/** Reads what a seller typed, such as "0.812". Null when it is not a weight in this range. */
export function toWeight(text: string, ordered: number): number | null {
  if (!/^\d{1,5}(\.\d{1,3})?$/.test(text.trim())) return null;
  const { min, max } = weightRange(ordered);
  const weight = Number(text);
  return weight >= min && weight <= max ? weight : null;
}

/** Until everything sold by weight is weighed, the total can still change. */
export const isEstimate = (
  order: Pick<Order, "status" | "order_item">,
): boolean =>
  IN_THE_SHOP.includes(order.status) &&
  order.order_item.some(
    (line) =>
      line.ordered_weight !== null &&
      line.actual_weight === null &&
      !line.removed_by_seller,
  );

// Changes that are not saved yet ----------------------------------------------

/** The order as it will be with these weights. */
export function withWeights(order: Order, weights: Weights): Order {
  return withLines(
    order,
    order.order_item.map((line) =>
      line.id in weights
        ? {
            ...line,
            actual_weight: weights[line.id],
            line_total: weightPrice(line.unit_price, weights[line.id]),
          }
        : line,
    ),
  );
}

/** The order as it will be when these lines are removed. */
export function withoutItems(order: Order, ids: string[]): Order {
  return withLines(
    order,
    order.order_item.map((line) =>
      ids.includes(line.id) ? { ...line, removed_by_seller: true } : line,
    ),
  );
}

/** The totals follow, with the same delivery fee. The database works them out again. */
function withLines(order: Order, lines: OrderLine[]): Order {
  const items = lines.reduce(
    (sum, line) => (line.removed_by_seller ? sum : sum + line.line_total),
    0,
  );
  return {
    ...order,
    order_item: lines,
    items_total: items,
    grand_total: items + order.delivery_fee,
  };
}
