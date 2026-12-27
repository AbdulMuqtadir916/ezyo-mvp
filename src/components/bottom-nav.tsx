"use client";

import { House, ReceiptText, Store, User, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/components/auth-provider";
import { useNewOrders } from "@/components/new-orders";
import { cn } from "@/lib/utils";

export type Tab = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** How many new orders of the shop are behind it. */
  waiting?: number;
};

type Visitor = {
  /** Null while it is not known. */
  isSignedIn: boolean | null;
  hasShop: boolean;
  waiting: number;
};

/** The tabs of the customer screens. Nobody sees pages that they can't open yet. */
export function customerTabs({ isSignedIn, hasShop, waiting }: Visitor): Tab[] {
  if (isSignedIn === null) return [];
  const home = { href: "/", label: "Home", icon: House };
  if (!isSignedIn) return [home];
  return [
    home,
    { href: "/orders", label: "My orders", icon: ReceiptText },
    ...(hasShop
      ? [{ href: "/shop", label: "My shop", icon: Store, waiting }]
      : []),
    { href: "/profile", label: "Profile", icon: User },
  ];
}

export function useCustomerTabs() {
  const { isSignedIn, profile } = useAuth();
  const { waiting } = useNewOrders();
  return customerTabs({
    isSignedIn,
    hasShop: Boolean(profile?.shop),
    waiting: waiting.length,
  });
}

export function openTab(pathname: string, tabs: Tab[]) {
  return tabs.find(
    ({ href }) =>
      pathname === href || (href !== "/" && pathname.startsWith(`${href}/`)),
  )?.href;
}

/** For phones. Wider screens have the SiteHeader. */
export function BottomNav() {
  const pathname = usePathname();
  const tabs = useCustomerTabs();
  // Inside a shop, the bar with the cart takes this place. With Home alone there is nothing
  // to choose.
  if (pathname.startsWith("/shops/") || tabs.length < 2) return null;
  return <PhoneNav tabs={tabs} current={openTab(pathname, tabs)} />;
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
        {tabs.map((tab) => {
          const active = tab.href === current;
          return (
            // A long name gets more room than a short one.
            <li key={tab.href} className="flex-auto">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-full flex-col items-center justify-center gap-1 text-label-sm whitespace-nowrap",
                  active ? "text-fg-brand" : "text-fg-secondary",
                )}
              >
                {active ? (
                  <span
                    aria-hidden
                    className="absolute top-0 h-[3px] w-8 rounded-full bg-primary-500"
                  />
                ) : null}
                <TabName tab={tab} iconClassName="size-6" />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

type TabNameProps = { tab: Tab; iconClassName: string };

/** The icon and the name, with the number of orders that wait for an answer. */
export function TabName({ tab, iconClassName }: TabNameProps) {
  const { icon: Icon, label, waiting = 0 } = tab;
  return (
    <>
      <span className={cn("relative", waiting > 0 && "md:mr-1.5")}>
        <Icon aria-hidden className={iconClassName} />
        {waiting > 0 ? (
          <span
            aria-hidden
            className="absolute -top-1.5 -right-2 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-warning px-1 text-label-sm font-bold text-on-primary"
          >
            {waiting}
          </span>
        ) : null}
      </span>
      {label}
      {waiting > 0 ? (
        <span className="sr-only">
          , {waiting} new {waiting === 1 ? "order" : "orders"}
        </span>
      ) : null}
    </>
  );
}
