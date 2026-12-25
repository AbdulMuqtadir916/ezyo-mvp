"use client";

import { MapPin, Store } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/empty-state";
import {
  LoadFailed,
  LoadingCards,
  type FrameComponent,
} from "@/components/signed-in";
import { TopBar } from "@/components/top-bar";
import { Button } from "@/components/ui/button";
import type { NearbyShop } from "@/lib/customer/nearby-shops";
import { changePlace, type DeliveryPlace } from "@/lib/customer/place";
import type { Loaded } from "@/lib/use-load";
import { cn } from "@/lib/utils";

type FrameProps = {
  title?: string;
  backHref?: string;
  backToLast?: boolean;
  onBack?: () => void;
  subtitle?: ReactNode;
  trailing?: ReactNode;
  /** Stays at the top, under the title. */
  below?: ReactNode;
  children: ReactNode;
};

/** The top bar and the width of the pages that show what a shop sells. */
export function Frame({
  title = "Shop",
  backHref = "/",
  backToLast,
  onBack,
  subtitle,
  trailing,
  below,
  children,
}: FrameProps) {
  return (
    <>
      <TopBar
        title={title}
        backHref={backHref}
        backToLast={backToLast}
        onBack={onBack}
        subtitle={subtitle}
        trailing={trailing}
      >
        {below}
      </TopBar>
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col">
        {children}
      </main>
    </>
  );
}

/** For a link with an id that cannot exist. */
export function NoPage() {
  return (
    <Frame>
      <EmptyState
        icon={Store}
        title="This page does not exist"
        subtitle="Check the link, or pick a shop from the list."
        action={<SeeShops />}
      />
    </Frame>
  );
}

type NoShopProps = {
  shop: Loaded<NearbyShop | null>;
  place: DeliveryPlace;
  frame: FrameComponent;
};

/** Stands in for the page while there is no shop to show, or when it does not deliver here. */
export function NoShop({ shop, place, frame: Frame }: NoShopProps) {
  const kind = place.id ? "address" : "location";
  return (
    <Frame>
      {shop.status === "loading" ? (
        <LoadingCards />
      ) : shop.status === "error" ? (
        <LoadFailed title="We could not load this shop" retry={shop.reload} />
      ) : (
        <EmptyState
          icon={MapPin}
          title={`This shop does not deliver to ${place.label}`}
          subtitle={`Choose another ${kind}, or see the shops that do.`}
          action={
            <div className="flex flex-col gap-3">
              <Button asChild>
                <Link href={changePlace(place)}>Change {kind}</Link>
              </Button>
              <SeeShops />
            </div>
          }
        />
      )}
    </Frame>
  );
}

function SeeShops() {
  return (
    <Button asChild variant="secondary">
      <Link href="/">See shops near you</Link>
    </Button>
  );
}

export function ClosedNotice({ className }: { className?: string }) {
  return (
    <p
      className={cn(
        "mx-4 mt-4 rounded-md border border-line bg-surface-1 p-3 text-body-md",
        className,
      )}
    >
      This shop is closed now. You can look around, but not order.
    </p>
  );
}
