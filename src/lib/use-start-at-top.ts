"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * For a screen that takes the place of a list on the same page: it starts at the top, not
 * where the list was. Give the ref to its heading or main (tabIndex -1), so that a screen
 * reader starts there too.
 */
export function useStartAtTop<T extends HTMLElement>() {
  const start = useRef<T>(null);

  useLayoutEffect(() => {
    start.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, []);

  return start;
}
