"use client";

import { useEffect, useRef } from "react";
import { ring, useCanRing, type Side } from "@/lib/use-sound";

/**
 * Rings when something is added to a list while Ezyo is open: an order for a shop, or news
 * for a customer. The id is the one of the shop or customer, and null stays silent.
 * In the background it leaves that to the notification, if this phone gets them.
 * Returns whether the browser lets it, which it does once the person has tapped the page.
 */
export function useOrderSound(
  side: Side,
  ownerId: string | null,
  list: { id: string }[] | undefined,
  hasNotifications: boolean,
) {
  const canRing = useCanRing(ownerId !== null);

  const known = useRef<{ ownerId: string; ids: Set<string> }>(undefined);
  useEffect(() => {
    if (ownerId === null || !list) return;
    const before =
      known.current?.ownerId === ownerId ? known.current.ids : undefined;
    known.current = { ownerId, ids: new Set(list.map(({ id }) => id)) };
    if (document.hidden && hasNotifications) return;
    if (before && list.some(({ id }) => !before.has(id))) ring(side);
  }, [side, ownerId, list, hasNotifications]);

  return canRing;
}
