import { formatPaise } from "@/lib/money";
import { isEstimate } from "@/lib/shop/orders";
import type { Order } from "./orders";

type OrderToPay = Pick<Order, "status" | "grand_total" | "order_item"> & {
  shop: Pick<Order["shop"], "upi_id">;
};

/** How to pay the shop, or why to wait: before this the total can change, or the order can end. */
export function upiNote(order: OrderToPay): string {
  if (order.status === "new" || order.status === "awaiting_customer") {
    return "Wait with paying until the order is accepted.";
  }
  if (isEstimate(order)) {
    return "Wait with paying until the shop has weighed everything. The total can still change.";
  }
  const amount = formatPaise(order.grand_total);
  return order.shop.upi_id
    ? `To pay, paste the UPI ID in your UPI app and enter ${amount}.`
    : `To pay, scan the QR code with your UPI app and enter ${amount}.`;
}
