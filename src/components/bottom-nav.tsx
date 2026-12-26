"use client";

import { House, ReceiptText, User, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export type Tab = { href: string; label: string; icon: LucideIcon };

export const customerTabs: Tab[] = [
  { href: "/", label: "Home", icon: House },
  { href: "/orders", label: "Orders", icon: ReceiptText },
  { href: "/profile", label: "Profile", icon: User },
];

export function openTab(pathname: string) {
  return customerTabs.find(
    ({ href }) =>
      pathname === href || (href !== "/" && pathname.startsWith(`${href}/`)),
  )?.href;
}

/** For phones. Wider screens have the SiteHeader. */
export function BottomNav() {
  const pathname = usePathname();
  // Inside a shop, the bar with the cart takes this place.
  if (pathname.startsWith("/shops/")) return null;
  return <PhoneNav tabs={customerTabs} current={openTab(pathname)} />;
}

type NavBarProps = {
  tabs: Tab[];
  /** The href of the tab that is open. */
  current?: string;
};

/** The tabs at the bottom, for phones. It keeps the room it covers free. */
export function PhoneNav(props: NavBarProps) {
  return (
    <div className="md:hidden">
      <div
        aria-hidden
        className="h-[calc(var(--spacing-bottomnav)+env(safe-area-inset-bottom))] shrink-0"
      />
      <NavBar {...props} />
    </div>
  );
}

function NavBar({ tabs, current }: NavBarProps) {
  return (
    <nav
      aria-label="Main"
      className="theme-navy fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface-solid pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto flex h-bottomnav max-w-md">
        {tabs.map(({ href, label, icon: Icon }) => {
          const active = href === current;
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-full flex-col items-center justify-center gap-1 text-label-sm",
                  active ? "text-fg-brand" : "text-fg-secondary",
                )}
              >
                {active ? (
                  <span
                    aria-hidden
                    className="absolute top-0 h-[3px] w-8 rounded-full bg-primary-500"
                  />
                ) : null}
                <Icon aria-hidden className="size-6" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
