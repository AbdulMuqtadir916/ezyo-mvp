import type { Order } from "@/lib/customer/orders";
import { FINISHED, isEstimate, type OrderStatus } from "@/lib/shop/orders";
import { leftToPay } from "./rider";

const UNANSWERED: OrderStatus[] = ["new", "awaiting_customer"];

/** "wait" while the shop can still change the total. Null when there is nothing to pay with UPI. */
export function upiStep(
  order: Pick<
    Order,
    "status" | "payment_method" | "order_item" | "grand_total" | "rider"
  >,
): "wait" | "pay" | null {
  if (order.payment_method !== "upi" || FINISHED.includes(order.status)) {
    return null;
  }
  if (leftToPay(order) === 0) return null;
  return UNANSWERED.includes(order.status) || isEstimate(order)
    ? "wait"
    : "pay";
}
