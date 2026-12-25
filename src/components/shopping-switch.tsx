"use client";

import Link from "next/link";
import { useAuth } from "@/components/auth-provider";
import { cn } from "@/lib/utils";

const sides = [
  { href: "/", label: "Shopping" },
  { href: "/shop", label: "My shop" },
] as const;

type ShoppingSwitchProps = { current: (typeof sides)[number]["href"] };

/** For people who are customer and shop staff on one phone. Others see nothing. */
export function ShoppingSwitch({ current }: ShoppingSwitchProps) {
  const { profile } = useAuth();
  if (!profile?.has_shop) return null;

  return (
    <nav aria-label="Shopping or my shop" className="px-4 pb-2">
      <ul className="flex rounded-lg border border-line bg-surface-1 p-1">
        {sides.map(({ href, label }) => (
          <li key={href} className="flex-1">
            <Link
              href={href}
              aria-current={href === current ? "page" : undefined}
              className={cn(
                "flex h-11 items-center justify-center rounded-md text-label-lg outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40",
                href === current
                  ? "bg-primary-500 font-bold text-on-primary"
                  : "text-fg-secondary",
              )}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
