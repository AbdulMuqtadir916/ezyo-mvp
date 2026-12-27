"use client";

import { useEffect, useRef } from "react";
import { ring, useCanRing } from "@/lib/use-sound";

/**
 * Rings when an order comes in for this shop while Ezyo is open; a null shop stays silent.
 * In the background it leaves that to the notification, if this phone gets them.
 * Returns whether the browser lets it, which it does once the person has tapped the page.
 */
export function useOrderSound(
  shopId: string | null,
  waiting: { id: string }[] | undefined,
  hasNotifications: boolean,
) {
  const canRing = useCanRing(shopId !== null);

  const known = useRef<{ shopId: string; ids: Set<string> }>(undefined);
  useEffect(() => {
    if (shopId === null || !waiting) return;
    const before =
      known.current?.shopId === shopId ? known.current.ids : undefined;
    known.current = { shopId, ids: new Set(waiting.map(({ id }) => id)) };
    if (document.hidden && hasNotifications) return;
    if (before && waiting.some(({ id }) => !before.has(id))) ring();
  }, [shopId, waiting, hasNotifications]);

  return canRing;
}
