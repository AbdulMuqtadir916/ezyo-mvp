import type { Order } from "@/lib/customer/orders";
import {
  FINISHED,
  isEstimate,
  orderNumber,
  type OrderStatus,
} from "@/lib/shop/orders";

export type Phone = "android" | "iphone";

type UpiApp = {
  id: string;
  name: string;
  /** The app on Google Play. */
  androidId: string;
  /** What its links start with on an iPhone. */
  iphoneLink: string;
};

const UPI_APPS: [UpiApp, ...UpiApp[]] = [
  {
    id: "phonepe",
    name: "PhonePe",
    androidId: "com.phonepe.app",
    iphoneLink: "phonepe://pay",
  },
  {
    id: "gpay",
    name: "Google Pay",
    androidId: "com.google.android.apps.nbu.paisa.user",
    iphoneLink: "gpay://upi/pay",
  },
  {
    id: "paytm",
    name: "Paytm",
    androidId: "net.one97.paytm",
    iphoneLink: "paytmmp://pay",
  },
];

export type Payment = {
  upiId: string;
  shopName: string;
  /** In paise. */
  amount: number;
  note: string;
};

/** A choice for the customer, with the link that opens it. */
export type PayOption = { id: string; name: string; href: string };

/** Null on a computer, where no UPI app can open. */
export function phoneOf(userAgent: string, touchPoints = 0): Phone | null {
  if (/android/i.test(userAgent)) return "android";
  // An iPad says that it is a Mac, but a Mac has no touch screen.
  const isIpad = /macintosh/i.test(userAgent) && touchPoints > 1;
  return isIpad || /iphone|ipad|ipod/i.test(userAgent) ? "iphone" : null;
}

function upiQuery({ upiId, shopName, amount, note }: Payment): string {
  // Not URLSearchParams: some apps show its + for a space as it is.
  return Object.entries({
    pa: upiId,
    pn: shopName,
    am: (amount / 100).toFixed(2),
    cu: "INR",
    tn: note,
  })
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join("&")
    .replace("%40", "@");
}

/**
 * The same choices for everyone: a website can't see which apps are installed.
 * An iPhone can't list its UPI apps, so only Android gets "Other UPI app".
 */
export function payOptions(
  phone: Phone,
  payment: Payment,
): [PayOption, ...PayOption[]] {
  const query = upiQuery(payment);
  const optionOf = ({ id, name, androidId, iphoneLink }: UpiApp) => ({
    id,
    name,
    href:
      phone === "android"
        ? `intent://pay?${query}#Intent;scheme=upi;package=${androidId};end`
        : `${iphoneLink}?${query}`,
  });
  const [first, ...rest] = UPI_APPS;
  const options: [PayOption, ...PayOption[]] = [
    optionOf(first),
    ...rest.map(optionOf),
  ];
  if (phone === "android") {
    options.push({
      id: "other",
      name: "Other UPI app",
      href: `upi://pay?${query}`,
    });
  }
  return options;
}

export const paymentOf = (
  order: Pick<Order, "id" | "grand_total" | "shop">,
  upiId: string,
): Payment => ({
  upiId,
  shopName: order.shop.name,
  amount: order.grand_total,
  note: `Ezyo order ${orderNumber(order.id)}`,
});

const UNANSWERED: OrderStatus[] = ["new", "awaiting_customer"];

/** "wait" while the shop can still change the total. Null when there is nothing to pay with UPI. */
export function upiStep(
  order: Pick<Order, "status" | "payment_method" | "order_item">,
): "wait" | "pay" | null {
  if (order.payment_method !== "upi" || FINISHED.includes(order.status)) {
    return null;
  }
  return UNANSWERED.includes(order.status) || isEstimate(order)
    ? "wait"
    : "pay";
}
