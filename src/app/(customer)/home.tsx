"use client";

import { ChevronDown, MapPin, Store } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { InstallCard } from "@/components/install-card";
import { LoadFailed, LoadingCards } from "@/components/signed-in";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WithAddress } from "@/components/with-address";
import type { Address } from "@/lib/customer/addresses";
import {
  formatDistance,
  loadNearbyShops,
  type NearbyShop,
} from "@/lib/customer/nearby-shops";
import { useLoad } from "@/lib/use-load";

export function Home() {
  return (
    <WithAddress>
      {(address) => (
        <>
          <DeliverTo address={address} />
          <Shops address={address} />
        </>
      )}
    </WithAddress>
  );
}

function DeliverTo({ address }: { address: Address }) {
  return (
    <Link
      href="/address"
      className="mx-4 flex min-h-11 items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
    >
      <MapPin aria-hidden className="size-5 shrink-0 text-primary-500" />
      <span className="min-w-0 truncate text-body-md">
        <span className="sr-only">Deliver to </span>
        <span className="font-semibold">{address.label}</span>
        <span className="text-fg-secondary"> · {address.address}</span>
      </span>
      <ChevronDown aria-hidden className="size-4 shrink-0" />
    </Link>
  );
}

function Shops({ address }: { address: Address }) {
  const shops = useLoad(address.id, () => loadNearbyShops(address));

  if (shops.status === "loading") return <LoadingCards />;
  if (shops.status === "error") {
    return (
      <LoadFailed title="We could not load the shops" retry={shops.reload} />
    );
  }
  if (shops.data.length === 0) {
    return (
      <EmptyState
        icon={Store}
        title="No shops deliver here yet"
        subtitle="Try another address, or come back soon."
        action={
          <Button asChild>
            <Link href="/address">Change address</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-6 p-4">
      <InstallCard why="Open your shops with one tap." />
      <section className="flex flex-col gap-3">
        <h2 className="text-heading-lg">Shops near you</h2>
        <ul className="flex flex-col gap-3">
          {shops.data.map((shop) => (
            <li key={shop.id}>
              <ShopCard shop={shop} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function ShopCard({ shop }: { shop: NearbyShop }) {
  return (
    <Link
      href={`/shops/${shop.id}`}
      className="flex min-h-20 items-center gap-3 rounded-lg border border-line bg-surface-1 p-3 outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
    >
      <span className="flex size-14 shrink-0 items-center justify-center rounded-md bg-surface-2">
        <Store aria-hidden className="size-6" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="line-clamp-2 text-heading-sm">{shop.name}</span>
        <span className="line-clamp-2 text-body-sm text-fg-secondary">
          {shop.category} · {formatDistance(shop.distance_km)}
        </span>
      </span>
      <Badge variant={shop.is_open ? "open" : "closed"}>
        {shop.is_open ? "Open" : "Closed"}
      </Badge>
    </Link>
  );
}
