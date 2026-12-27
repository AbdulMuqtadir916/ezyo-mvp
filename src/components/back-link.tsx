"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { goBack, goBackTo } from "@/lib/go-back";

type BackLinkProps = {
  /** The page above this one. */
  href: string;
  /** Rather to the page the person came from. href is for someone who opened a link. */
  toLast?: boolean;
  /** Runs instead, for example to close a search first. */
  onBack?: () => void;
};

/**
 * The Back button. It goes back in the history of the tab where it can: a new entry each time
 * would lead people round in circles.
 */
export function BackLink({ href, toLast = false, onBack }: BackLinkProps) {
  return (
    <Link
      href={href}
      replace
      aria-label="Back"
      onNavigate={(event) => {
        if (onBack) {
          event.preventDefault();
          onBack();
        } else if (toLast ? goBack() : goBackTo(href)) {
          event.preventDefault();
        }
      }}
      className="flex size-11 shrink-0 items-center justify-center rounded-full bg-surface-2"
    >
      <ArrowLeft aria-hidden className="size-6" />
    </Link>
  );
}
