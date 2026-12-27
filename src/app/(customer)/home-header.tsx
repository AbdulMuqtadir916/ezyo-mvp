"use client";

import { ChevronDown, MapPin, ShoppingCart, User } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useAuth } from "@/components/auth-provider";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useCartCounts } from "@/lib/customer/cart";
import type { NearbyShop } from "@/lib/customer/nearby-shops";
import { changePlace, type DeliveryPlace } from "@/lib/customer/place";
import { cn } from "@/lib/utils";

const FOCUS =
  "outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40";
const ICON = cn(
  FOCUS,
  "relative flex size-11 shrink-0 items-center justify-center rounded-full",
);
const TOP =
  "theme-navy bg-app pt-[max(0.75rem,env(safe-area-inset-top))] md:top-siteheader";

/** Before there is a place to show shops for. A wide screen has the SiteHeader. */
export function WelcomeHeader() {
  return (
    <header className={cn(TOP, "md:hidden")}>
      <div className="flex h-topbar items-center justify-between px-4">
        <Logo />
        <Me />
      </div>
    </header>
  );
}

/** The way to Profile, or to sign in. For phones, and empty until it is known which. */
function Me() {
  const { isSignedIn } = useAuth();
  if (isSignedIn === null) return null;
  return isSignedIn ? (
    <Link
      href="/profile"
      aria-label="Profile"
      className={cn(ICON, "md:hidden")}
    >
      <User aria-hidden className="size-6" />
    </Link>
  ) : (
    <Button asChild size="md" className="px-4 md:hidden">
      <Link href="/login">Sign in</Link>
    </Button>
  );
}

type HomeHeaderProps = {
  place: DeliveryPlace;
  shops?: NearbyShop[];
  /** The search bar. */
  children: ReactNode;
};

export function HomeHeader({ place, shops = [], children }: HomeHeaderProps) {
  return (
    <header className={cn(TOP, "sticky top-0 z-10 pb-3")}>
      {/* On a phone the search and the cart are a row of their own. */}
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-1.5 px-4 md:gap-x-4">
        <span className="flex h-topbar items-center md:hidden">
          <Logo />
        </span>
        <div className="flex min-w-0 flex-1 md:flex-none">
          <DeliverTo place={place} />
        </div>
        <Me />
        <div className="min-w-0 flex-1 basis-[calc(100%-3.5rem)] md:basis-0">
          {children}
        </div>
        <CartButton shops={shops} />
      </div>
    </header>
  );
}

/** Where the order goes: a field beside the search, or on a phone two lines beside the logo. */
function DeliverTo({ place }: { place: DeliveryPlace }) {
  return (
    <>
      <Link
        href={changePlace(place)}
        className={cn(
          FOCUS,
          "flex h-12 max-w-72 items-center gap-2 rounded-full border border-line bg-surface-2 px-4 text-body-md max-md:hidden lg:max-w-96",
        )}
      >
        <MapPin aria-hidden className="size-5 shrink-0 text-fg-brand" />
        <span className="shrink-0 text-fg-secondary">Deliver to</span>
        <span className="min-w-0 truncate font-semibold">{place.label}</span>
        <ChevronDown
          aria-hidden
          className="size-5 shrink-0 text-fg-secondary"
        />
      </Link>
      <Link
        href={changePlace(place)}
        className={cn(
          FOCUS,
          "ml-1 flex min-h-11 min-w-0 items-center gap-4 rounded-md md:hidden",
        )}
      >
        <span aria-hidden className="h-7 w-px shrink-0 bg-line-strong" />
        <span className="min-w-0">
          <span className="block text-label-sm text-fg-secondary">
            Deliver to
          </span>
          <span className="flex items-center gap-1">
            <span className="truncate text-label-lg font-semibold first-letter:uppercase">
              {place.label}
            </span>
            <ChevronDown aria-hidden className="size-4 shrink-0" />
          </span>
        </span>
      </Link>
    </>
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
