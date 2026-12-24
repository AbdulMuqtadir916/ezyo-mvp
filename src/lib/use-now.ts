"use client";

import { useSyncExternalStore } from "react";

const EVERY_MS = 10_000;

function tick(changed: () => void) {
  const timer = setInterval(changed, EVERY_MS / 10);
  return () => clearInterval(timer);
}

/**
 * The time in milliseconds, for counting down minutes. It moves on every 10 seconds, and is
 * a little ahead, so that 10 minutes do not start as 11.
 */
export function useNow() {
  return useSyncExternalStore(
    tick,
    () => Math.ceil(Date.now() / EVERY_MS) * EVERY_MS,
    () => 0,
  );
}
