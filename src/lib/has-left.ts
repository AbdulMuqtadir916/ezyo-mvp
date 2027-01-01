import type { FocusEvent } from "react";

/**
 * For saving on blur: true when the person went on to something else on the page. Not when they
 * only switched to another app or window, because then they may be halfway through typing.
 */
export function hasLeft({ currentTarget, relatedTarget }: FocusEvent) {
  return (
    !currentTarget.contains(relatedTarget) &&
    !currentTarget.contains(document.activeElement) &&
    document.visibilityState === "visible" &&
    document.hasFocus()
  );
}
