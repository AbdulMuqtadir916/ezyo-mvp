"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useAuth } from "@/components/auth-provider";
import {
  openTab,
  TabName,
  useCustomerTabs,
  type Tab,
} from "@/components/bottom-nav";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** The HeaderBar of the customer screens. */
export function SiteHeader() {
  const { isSignedIn } = useAuth();
  const pathname = usePathname();
  const tabs = useCustomerTabs();

  return (
    <HeaderBar
      homeHref="/"
      tabs={tabs}
      current={openTab(pathname, tabs)}
      trailing={
        isSignedIn === false ? (
          <Button asChild size="md">
            <Link href="/login">Sign in</Link>
          </Button>
        ) : null
      }
    />
  );
}

type HeaderBarProps = {
  /** Where the logo leads. */
  homeHref: string;
  tabs?: Tab[];
  /** The href of the tab that is open. */
  current?: string;
  /** After the tabs, such as the button to sign in. */
  trailing?: ReactNode;
};

/** The top of every screen on a tablet or computer, in place of the tabs at the bottom. */
export function HeaderBar({
  homeHref,
  tabs = [],
  current,
  trailing,
}: HeaderBarProps) {
  return (
    <div className="theme-navy sticky top-0 z-20 -mb-px bg-app max-md:hidden">
      <div className="mx-auto flex h-siteheader max-w-6xl items-center gap-4 px-4">
        <Link
          href={homeHref}
          className="mr-auto rounded-md outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
        >
          <Logo />
        </Link>
        {tabs.length > 0 ? (
          <nav aria-label="Main">
            <ul className="flex gap-2">
              {tabs.map((tab) => (
                <li key={tab.href}>
                  <Link
                    href={tab.href}
                    aria-current={tab.href === current ? "page" : undefined}
                    className={cn(
                      "flex h-11 items-center gap-2 rounded-full px-4 text-label-lg whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40",
                      tab.href === current
                        ? "bg-surface-2 text-fg-brand"
                        : "text-fg-secondary",
                    )}
                  >
                    <TabName tab={tab} iconClassName="size-5" />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
        {trailing}
      </div>
    </div>
  );
}
