import { STATUS_TEXT } from "@/lib/customer/orders";
import { customerText, type Change } from "@/lib/push/messages";
import { getSupabase } from "@/lib/supabase/client";

/** The last thing that happened to an order. The id is the one of the order_event. */
export type LastChange = Change & { id: string; by_customer: boolean };

/** An order that changes is one of the last ones. */
const MOST_ORDERS = 10;

type Row = Pick<Change, "grand_total" | "cancelled_by"> & {
  id: string;
  reject_reason: string | null;
  cancel_reason: string | null;
  shop: { name: string };
  order_event: (Pick<Change, "from_status" | "to_status"> & {
    id: string;
    actor_id: string | null;
  })[];
};

/** One for each of the last orders of this customer. */
export async function loadLastChanges(
  customerId: string,
): Promise<LastChange[]> {
  const { data } = await getSupabase()
    .from("order")
    .select(
      `id, grand_total, cancelled_by, reject_reason, cancel_reason, shop(name),
      order_event(id, from_status, to_status, actor_id)`,
    )
    // Shop staff may read the orders of their shop too.
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .limit(MOST_ORDERS)
    .order("created_at", { referencedTable: "order_event", ascending: false })
    .limit(1, { referencedTable: "order_event" })
    .throwOnError();
  return (data as unknown as Row[]).flatMap(({ order_event, ...order }) =>
    order_event.map(({ id, actor_id, from_status, to_status }) => ({
      id,
      by_customer: actor_id === customerId,
      from_status,
      to_status,
      order_id: order.id,
      cancelled_by: order.cancelled_by,
      reason: order.reject_reason ?? order.cancel_reason,
      grand_total: order.grand_total,
      shop_name: order.shop.name,
    })),
  );
}

export type News = LastChange & { title: string; body: string };

/** What to tell the customer: not what they know, and not what they did themselves. */
export const newsIn = (changes: LastChange[], known: string[]): News[] =>
  changes.flatMap((change) => {
    if (known.includes(change.id) || change.by_customer) return [];
    const text = customerText(change);
    return text ? [{ ...change, ...text }] : [];
  });

/** What the pop-up says. There is at least one. */
export function announceNews(news: News[]) {
  const [{ title, body, order_id }, ...others] = news;
  if (others.length === 0) {
    return {
      title,
      text: body,
      button: "View order",
      href: `/orders/${order_id}`,
    };
  }
  return {
    title: `${news.length} of your orders changed`,
    text: news
      .map((one) => `${one.shop_name}: ${STATUS_TEXT[one.to_status]}`)
      .join("\n"),
    button: "My orders",
    href: "/orders",
  };
}
