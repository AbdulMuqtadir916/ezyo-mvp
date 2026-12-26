import { getSupabase } from "@/lib/supabase/client";
import type { Order } from "@/lib/shop/orders";

/** Why some orders ended without being completed. */
export type Ended = {
  status: "rejected" | "cancelled";
  cancelled_by: Order["cancelled_by"];
  reason: string | null;
  orders: number;
};

export type Numbers = {
  orders: number;
  /** The ones that were picked up count too, here and in the value. */
  delivered: number;
  /** In paise, with the delivery fee. */
  delivered_value: number;
  /** The average. Null when the shop has not accepted any. */
  seconds_to_accept: number | null;
  /** The most frequent reason first. */
  ended: Ended[];
};

/** Orders count for the day they were placed. The week starts on Monday. */
export async function loadNumbers(shopId: string) {
  const { data } = await getSupabase()
    .rpc("shop_numbers", { shop_id: shopId })
    .throwOnError();
  return data as { today: Numbers; week: Numbers };
}

/** 45 becomes "45 sec" and 170 becomes "3 min". */
export function formatSeconds(seconds: number): string {
  return seconds < 60 ? `${seconds} sec` : `${Math.round(seconds / 60)} min`;
}

export function endedText({ status, cancelled_by, reason }: Ended): string {
  if (cancelled_by === "customer") return "Cancelled by the customer";
  return `${status === "rejected" ? "Rejected" : "Cancelled"}: ${reason}`;
}
