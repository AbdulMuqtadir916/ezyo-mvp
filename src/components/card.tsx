import type { LucideIcon } from "lucide-react";

/** A white card on a grey customer page. */
export const CARD = "rounded-xl bg-app p-4";

/** Goes with CARD when the whole card can be tapped. */
export const CARD_LINK =
  "outline-none transition-colors active:bg-surface-1 focus-visible:ring-2 focus-visible:ring-primary-500/40";

/** The green circle at the start of a card. */
export function IconCircle({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-50">
      <Icon aria-hidden className="size-5 text-fg-brand" />
    </span>
  );
}
