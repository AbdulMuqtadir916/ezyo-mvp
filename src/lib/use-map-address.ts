import { useRef } from "react";

/** What to show in the field: what the person typed, or else what the map found now. */
export function keepTyped(text: string, before: string, found: string) {
  return text.trim() === "" || text === before ? found : text;
}

/**
 * Lets the map fill in an address field. It replaces what the map filled in before, so the
 * address follows the pin, and never what the person typed. `start` is what the field starts
 * with, for a place that was picked on a map before.
 */
export function useMapAddress(
  setText: (update: (old: string) => string) => void,
  start = "",
) {
  /** What the map filled in last, to tell it from what the person typed. */
  const filledIn = useRef(start);

  return function fillIn(found: string) {
    const before = filledIn.current;
    filledIn.current = found;
    setText((old) => keepTyped(old, before, found));
  };
}
