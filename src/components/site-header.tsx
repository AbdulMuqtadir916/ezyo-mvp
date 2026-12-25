"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { customerTabs, openTab, type Tab } from "@/components/bottom-nav";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";

/** The HeaderBar of the customer screens. Home has the tabs in its own header. */
export function SiteHeader() {
  const pathname = usePathname();
  if (pathname === "/") return null;
  return (
    <HeaderBar homeHref="/" tabs={customerTabs} current={openTab(pathname)} />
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
        <HeaderTabs tabs={tabs} current={current} />
      </div>
    </div>
  );
}

type HeaderTabsProps = Pick<HeaderBarProps, "tabs" | "current"> & {
  /** Beside a search bar: only icons, until there is room for the words. */
  isCompact?: boolean;
};

export function HeaderTabs({ tabs = [], current, isCompact }: HeaderTabsProps) {
  if (tabs.length === 0) return null;
  return (
    <nav aria-label="Main">
      <ul className={cn("flex gap-2", isCompact && "gap-0 lg:gap-1")}>
        {tabs.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={href === current ? "page" : undefined}
              className={cn(
                "flex h-11 items-center gap-2 rounded-full px-4 text-label-lg outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40",
                isCompact && "max-lg:px-3",
                href === current
                  ? "bg-surface-2 text-fg-brand"
                  : "text-fg-secondary hover:text-fg",
              )}
            >
              <Icon aria-hidden className="size-5" />
              <span className={cn(isCompact && "max-lg:sr-only")}>{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
