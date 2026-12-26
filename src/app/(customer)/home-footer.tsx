"use client";

import Link from "next/link";
import { useAuth } from "@/components/auth-provider";
import { cn } from "@/lib/utils";

/**
 * The end of Home. On a phone the tabs take this place once someone is signed in, and Profile
 * has the link instead.
 */
export function HomeFooter() {
  const { isSignedIn } = useAuth();
  return (
    <footer
      className={cn(
        "mt-auto px-4 pt-3 pb-[env(safe-area-inset-bottom)]",
        isSignedIn !== false && "max-md:hidden",
      )}
    >
      <div className="flex min-h-14 items-center justify-between gap-4 border-t border-line text-body-sm text-fg-secondary">
        © 2026 Ezyo
        <Link
          href="/privacy"
          className="-mr-1 flex min-h-11 items-center rounded-md px-1 text-label-lg text-fg-brand outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
        >
          Privacy and terms
        </Link>
      </div>
    </footer>
  );
}
