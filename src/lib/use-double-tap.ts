"use client";

import { useLayoutEffect, useRef } from "react";

const DOUBLE_TAP_MS = 500;

/**
 * The second tap of a double tap can hit a button that has just shown up in the same place.
 * This tells whether a tap comes too soon to be meant for it. The time starts when the
 * button is first on screen, and again when what it stands for changes.
 */
export function useDoubleTap(standsFor?: string) {
  const shownAt = useRef(0);
  useLayoutEffect(() => {
    shownAt.current = Date.now();
  }, [standsFor]);

  return () => Date.now() - shownAt.current < DOUBLE_TAP_MS;
}
