import { useRef } from "react";

/** What to show in the field: what the person typed, or else what the map found now. */
export function keepTyped(text: string, before: string, found: string) {
  return text.trim() === "" || text === before ? found : text;
}

/**
 * Lets the map fill in an address field. It replaces what the map filled in before, so the
 * address follows the pin, and never what the person typed.
 */
export function useMapAddress(
  setText: (update: (old: string) => string) => void,
) {
  /** What the map filled in last, to tell it from what the person typed. */
  const filledIn = useRef("");

  return function fillIn(found: string) {
    const before = filledIn.current;
    filledIn.current = found;
    setText((old) => keepTyped(old, before, found));
  };
}
