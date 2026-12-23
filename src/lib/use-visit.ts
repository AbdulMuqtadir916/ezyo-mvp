"use client";

import { useLayoutEffect, useState } from "react";

/**
 * A number that changes when the person leaves the screen. Next.js keeps a screen and
 * everything typed in it (cacheComponents). With this in its key, a form starts afresh.
 */
export function useVisit() {
  const [visit, setVisit] = useState(0);
  useLayoutEffect(() => () => setVisit((count) => count + 1), []);
  return visit;
}
