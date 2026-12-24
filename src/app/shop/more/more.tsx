"use client";

import { ChevronRight, Users } from "lucide-react";
import Link from "next/link";
import { TopBar } from "@/components/top-bar";
import { ShopGate } from "../shop-gate";
import { ShopNav } from "../shop-nav";

const screens = [
  {
    href: "/shop/staff",
    title: "Staff",
    subtitle: "Who works in your shop, and what they may do",
    icon: Users,
  },
];

/** The way to the screens that only the owner has. */
export function More() {
  return (
    <ShopGate title="More" backHref="/shop" needs="owner">
      {(shop) => (
        <>
          <TopBar title="More" />
          <main className="flex flex-1 flex-col">
            <ul className="flex flex-col gap-3 p-4">
              {screens.map(({ href, title, subtitle, icon: Icon }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="flex min-h-20 items-center gap-3 rounded-lg border border-line bg-surface-1 p-4 outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
                  >
                    <Icon aria-hidden className="size-6 shrink-0" />
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="text-heading-sm">{title}</span>
                      <span className="text-body-md text-fg-secondary">
                        {subtitle}
                      </span>
                    </span>
                    <ChevronRight aria-hidden className="size-6 shrink-0" />
                  </Link>
                </li>
              ))}
            </ul>
          </main>
          <ShopNav shop={shop} current="/shop/more" />
        </>
      )}
    </ShopGate>
  );
}
