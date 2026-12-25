import { addDays, dayInIndia, daysBetween, formatDate } from "@/lib/dates";
import type { Order } from "@/lib/shop/orders";
import type { Subscription } from "@/lib/shop/subscription";
import { getSupabase } from "@/lib/supabase/client";
import { loadAdminShops, type AdminShop } from "./shops";

const MINUTE = 60_000;
/** From then on, Ezyo phones the shop. */
export const LATE_MINUTES = 5;
/** The job runs every minute. An order that is over for longer means it has stopped. */
const JOB_STOPPED_MINUTES = 3;

export type WaitingOrder = Pick<
  Order,
  "id" | "grand_total" | "created_at" | "accept_deadline"
> & { shop_id: string };

type Overview = {
  loadedAt: number;
  shops: AdminShop[];
  /** Orders that no shop has answered yet, the oldest first. */
  waiting: WaitingOrder[];
  /** Placed since midnight in India. */
  today: { status: Order["status"] }[];
};

export async function loadOverview(now = Date.now()): Promise<Overview> {
  const orders = () => getSupabase().from("order");
  const [shops, waiting, today] = await Promise.all([
    loadAdminShops(),
    orders()
      .select("id, shop_id, grand_total, created_at, accept_deadline")
      .eq("status", "new")
      .order("created_at")
      .throwOnError(),
    orders()
      .select("status")
      .gte("created_at", `${dayInIndia(now)}T00:00:00+05:30`)
      .throwOnError(),
  ]);
  return {
    loadedAt: now,
    shops,
    waiting: waiting.data as WaitingOrder[],
    today: today.data as Overview["today"],
  };
}

/** How many whole minutes an order has waited. */
export const minutesWaiting = (order: WaitingOrder, now: number) =>
  Math.max(0, Math.floor((now - Date.parse(order.created_at)) / MINUTE));

export const isLate = (order: WaitingOrder, now: number) =>
  now - Date.parse(order.created_at) > LATE_MINUTES * MINUTE;

/**
 * Late orders should have been cancelled by the database job, and were not. This is about
 * the time of loading: without internet, the orders on the screen only look late.
 */
export const hasJobStopped = ({
  waiting,
  loadedAt,
}: Pick<Overview, "waiting" | "loadedAt">) =>
  waiting.some(
    ({ accept_deadline }) =>
      loadedAt - Date.parse(accept_deadline) > JOB_STOPPED_MINUTES * MINUTE,
  );

const GRACE_DAYS = 3;
const SOON_DAYS = 5;

/** How a shop stands with its payments, in a few words for Ezyo. */
export function paymentState(subscription: Subscription | null, today: string) {
  const until = subscription?.paid_until;
  if (!until) return { text: "Not paid yet, hidden", isDue: true };
  const daysLeft = daysBetween(today, until);
  if (daysLeft < -GRACE_DAYS) {
    return { text: `Hidden, paid until ${formatDate(until)}`, isDue: true };
  }
  if (daysLeft < 0) {
    return {
      text: `Ended ${formatDate(until)}, hidden after ${formatDate(addDays(until, GRACE_DAYS))}`,
      isDue: true,
    };
  }
  return {
    text: `Paid until ${formatDate(until)}`,
    isDue: daysLeft <= SOON_DAYS,
  };
}

/** The shops whose owner says that it is paid, the longest waiting first. */
export const paymentsToConfirm = (shops: AdminShop[]) =>
  shops
    .filter(({ subscription }) => subscription?.status === "payment_sent")
    .sort((a, b) =>
      String(a.subscription?.owner_marked_paid_at).localeCompare(
        String(b.subscription?.owner_marked_paid_at),
      ),
    );

/** Adds a month, and returns the new last paid day. */
export async function confirmPayment(
  shopId: string,
  seenPaidUntil: string | null,
  note: string,
): Promise<string> {
  const { data } = await getSupabase()
    .rpc("confirm_payment", {
      shop_id: shopId,
      seen_paid_until: seenPaidUntil,
      note,
    })
    .throwOnError();
  return data as string;
}

/** For reading: 12 min, 5 h or 2 days. */
export function waitText(minutes: number) {
  if (minutes < 120) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return hours < 48 ? `${hours} h` : `${Math.floor(hours / 24)} days`;
}
