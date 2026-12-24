"use client";

import { useState } from "react";
import { useOrderChanges } from "@/lib/shop/order-changes";
import { useLoad } from "@/lib/use-load";

/**
 * Loads orders of this customer, and loads them again when one changes. That can fail, for
 * example without internet: then the last answer stays, and isStale is true.
 */
export function useLiveOrders<T>(
  customerId: string,
  key: string,
  load: () => Promise<T>,
) {
  const { status, data, reload } = useLoad(key, load);
  useOrderChanges(`customer:${customerId}`, reload);
  const [latest, setLatest] = useState<{ data: T }>();
  if (status === "ready" && data !== latest?.data) setLatest({ data });
  return { latest, isStale: status !== "ready", status, reload };
}
