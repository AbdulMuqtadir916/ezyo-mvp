"use client";

import { ChevronDown, ShoppingCart, User } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import type { Address } from "@/lib/customer/addresses";
import { useCartCounts } from "@/lib/customer/cart";
import type { NearbyShop } from "@/lib/customer/nearby-shops";
import { cn } from "@/lib/utils";

type HomeHeaderProps = {
  address?: Address;
  shops?: NearbyShop[];
  /** The search bar. It stays at the top too. */
  children?: ReactNode;
};

const ICON =
  "relative flex size-11 md:order-last shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40";

export function HomeHeader({ address, shops = [], children }: HomeHeaderProps) {
  return (
    <header className="theme-navy sticky top-0 z-10 bg-app md:top-siteheader pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
      {/* On a phone the search is a row of its own. A wide screen has the SiteHeader. */}
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 px-4">
        <span className="flex h-topbar items-center md:hidden">
          <Logo />
        </span>
        <div className="min-w-0 flex-1 md:max-w-60 md:flex-none">
          {address ? (
            <Link
              href="/address"
              className="flex min-h-11 max-w-full items-center gap-1 rounded-md px-2 text-body-md outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
            >
              <span className="sr-only">Deliver to</span>
              <span className="truncate">{address.label}</span>
              <ChevronDown aria-hidden className="size-5 shrink-0" />
            </Link>
          ) : null}
        </div>
        <CartButton shops={shops} />
        <Link
          href="/profile"
          aria-label="Profile"
          className={cn(ICON, "md:hidden")}
        >
          <User aria-hidden className="size-6" />
        </Link>
        <div className="basis-full md:flex-1 md:basis-0">{children}</div>
      </div>
    </header>
  );
}

/** Every shop has its own cart, so with more than one the customer picks. */
function CartButton({ shops }: { shops: NearbyShop[] }) {
  const [isPicking, setPicking] = useState(false);
  const carts = useCartCounts(shops.map((shop) => shop.id));
  const total = carts.reduce((sum, { count }) => sum + count, 0);
  const label = `Cart, ${itemsText(total)}`;
  const icon = (
    <>
      <ShoppingCart aria-hidden className="size-6" />
      {total > 0 ? (
        <span
          aria-hidden
          className="absolute top-0 right-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary-500 px-1 text-label-sm font-bold text-on-primary"
        >
          {total}
        </span>
      ) : null}
    </>
  );

  if (carts.length === 1) {
    return (
      <Link
        href={`/shops/${carts[0].shopId}/cart`}
        aria-label={label}
        className={ICON}
      >
        {icon}
      </Link>
    );
  }
  return (
    <>
      <button
        type="button"
        aria-label={label}
        onClick={() => setPicking(true)}
        className={ICON}
      >
        {icon}
      </button>
      {isPicking ? (
        // The sheet is light, like the rest of the page.
        <div className="theme-light">
          <Sheet
            title={total > 0 ? "Your carts" : "Your cart is empty"}
            onClose={() => setPicking(false)}
          >
            {total > 0 ? (
              <ul className="flex flex-col gap-3">
                {carts.map(({ shopId, count }) => (
                  <li key={shopId}>
                    <Button
                      asChild
                      variant="secondary"
                      className="w-full justify-between"
                    >
                      <Link href={`/shops/${shopId}/cart`}>
                        <span className="truncate">
                          {shops.find((shop) => shop.id === shopId)?.name}
                        </span>
                        <span>{itemsText(count)}</span>
                      </Link>
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-body-md text-fg-secondary">
                Open a shop and add something first.
              </p>
            )}
          </Sheet>
        </div>
      ) : null}
    </>
  );
}

function itemsText(count: number) {
  return `${count} ${count === 1 ? "item" : "items"}`;
}
