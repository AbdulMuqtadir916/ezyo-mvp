import { addDays, daysBetween, formatDate } from "@/lib/dates";
import { getSupabase } from "@/lib/supabase/client";

/** How long customers still see a shop. The database does it: private.is_shop_live. */
const GRACE_DAYS = 3;
const REMIND_DAYS = 5;

export type Subscription = {
  /** payment_sent: the owner says that it is paid, and Ezyo has not confirmed it yet. */
  status: "active" | "payment_sent" | "lapsed";
  /** The last paid day. Null until the first payment is confirmed. */
  paid_until: string | null;
  /** In paise. */
  monthly_amount: number;
  owner_marked_paid_at: string | null;
};

/** Null when Ezyo has not started one for this shop. */
export async function loadSubscription(
  shopId: string,
): Promise<Subscription | null> {
  const { data } = await getSupabase()
    .from("subscription")
    .select("status, paid_until, monthly_amount, owner_marked_paid_at")
    .eq("shop_id", shopId)
    .maybeSingle()
    .throwOnError();
  return data;
}

/** Where owners send the money. */
export async function loadPayTo() {
  const { data } = await getSupabase()
    .from("app_setting")
    .select("key, value")
    .in("key", ["ezyo_upi_id", "ezyo_upi_name"])
    .throwOnError();
  const { ezyo_upi_id: upiId, ezyo_upi_name: name } = Object.fromEntries(
    data.map(({ key, value }) => [key, value]),
  ) as Record<string, string | undefined>;
  return { upiId, name };
}

/** The owner says that it is paid. Ezyo checks that, and adds a month. */
export const markPaid = (shopId: string) =>
  getSupabase()
    .rpc("mark_subscription_paid", { shop_id: shopId })
    .throwOnError();

/** How a shop stands on a day, in words for the owner. */
export function standingOf(subscription: Subscription | null, today: string) {
  const paidUntil = subscription?.paid_until;
  const isSent = subscription?.status === "payment_sent";
  const daysLeft = paidUntil ? daysBetween(today, paidUntil) : -Infinity;
  /** Customers don't see the shop. */
  const isHidden = daysLeft < -GRACE_DAYS;
  /** The owner has to pay now. */
  const isDue = !isSent && daysLeft <= REMIND_DAYS;

  const say = (title: string, text: string) => ({
    title,
    text,
    isHidden,
    isDue,
  });
  const checking = "Ezyo is checking your payment.";

  if (!subscription || !paidUntil) {
    return say(
      "Customers can't see your shop yet",
      !subscription
        ? "Ask Ezyo to start your subscription."
        : isSent
          ? checking
          : "Pay for the first month to start.",
    );
  }
  const until = formatDate(paidUntil);
  if (isHidden) {
    return say(
      "Customers can't see your shop",
      isSent
        ? checking
        : `Your subscription ended on ${until}. Pay Ezyo to show it again.`,
    );
  }
  if (daysLeft < 0) {
    const last = formatDate(addDays(paidUntil, GRACE_DAYS));
    return say(
      `Your subscription ended on ${until}`,
      isSent
        ? `${checking} Without it, customers can't see your shop after ${last}.`
        : `Pay by ${last}, or customers can't see your shop any more.`,
    );
  }
  if (isDue) {
    const when = ["today", "tomorrow"][daysLeft] ?? `on ${until}`;
    return say(
      `Your subscription ends ${when}`,
      "Pay Ezyo for the next month.",
    );
  }
  return say(
    `Paid until ${until}`,
    isSent
      ? checking
      : `You will see a reminder ${REMIND_DAYS} days before it ends.`,
  );
}
