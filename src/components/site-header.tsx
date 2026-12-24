"use client";

import { User } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { customerTabs, openTab, type Tab } from "@/components/bottom-nav";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";

/** The HeaderBar of the customer screens. */
export function SiteHeader() {
  return (
    <HeaderBar
      homeHref="/"
      tabs={customerTabs}
      current={openTab(usePathname())}
    />
  );
}

/** The HeaderBar of the Admin screens. Profile has "Log out", and leads to the shops too. */
export function AdminHeader() {
  return (
    <HeaderBar
      homeHref="/"
      tabs={[{ href: "/profile", label: "Profile", icon: User }]}
    />
  );
}

type HeaderBarProps = {
  /** Where the logo leads. */
  homeHref: string;
  tabs?: Tab[];
  /** The href of the tab that is open. */
  current?: string;
};

/** The top of every screen on a tablet or computer, in place of the tabs at the bottom. */
export function HeaderBar({ homeHref, tabs = [], current }: HeaderBarProps) {
  return (
    <div className="theme-navy sticky top-0 z-20 -mb-px bg-app max-md:hidden">
      <div className="mx-auto flex h-siteheader max-w-6xl items-center justify-between px-4">
        <Link
          href={homeHref}
          className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
        >
          <Logo />
        </Link>
        {tabs.length > 0 ? (
          <nav aria-label="Main">
            <ul className="flex gap-2">
              {tabs.map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={href === current ? "page" : undefined}
                    className={cn(
                      "flex h-11 items-center gap-2 rounded-full px-4 text-label-lg outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40",
                      href === current
                        ? "bg-surface-2 text-fg-brand"
                        : "text-fg-secondary",
                    )}
                  >
                    <Icon aria-hidden className="size-5" />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </div>
    </div>
  );
}
