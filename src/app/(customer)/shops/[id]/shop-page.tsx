"use client";

import { ChevronRight, MapPin, ShoppingCart, Store } from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { EmptyState } from "@/components/empty-state";
import { LoadFailed, LoadingCards } from "@/components/signed-in";
import { TopBar } from "@/components/top-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WithAddress } from "@/components/with-address";
import type { Address } from "@/lib/customer/addresses";
import { isId, loadShop, loadVisibleCategories } from "@/lib/customer/browse";
import { useCart } from "@/lib/customer/cart";
import { pathTo } from "@/lib/shop/catalogue";
import { useLoad } from "@/lib/use-load";
import { Catalogue } from "./catalogue";

export function ShopPage() {
  const { id } = useParams<{ id: string }>();
  // The open category is in the address bar, so the phone's Back button goes up a level.
  const inside = useSearchParams().get("in");

  if (!isId(id) || (inside && !isId(inside))) {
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
  return (
    <WithAddress frame={Frame}>
      {(address) => <Shop key={id} id={id} inside={inside} address={address} />}
    </WithAddress>
  );
}

type ShopProps = { id: string; inside: string | null; address: Address };

function Shop({ id, inside, address }: ShopProps) {
  const shop = useLoad(`${id} ${address.id}`, () => loadShop(id, address));
  const categories = useLoad(id, () => loadVisibleCategories(id));

  // A search belongs to the level it was typed in, so leaving that level ends it.
  const [search, setSearch] = useState({ text: "", inside });
  const text = search.inside === inside ? search.text : "";
  const setText = (next: string) => setSearch({ text: next, inside });

  if (shop.status === "loading") {
    return (
      <Frame>
        <LoadingCards />
      </Frame>
    );
  }
  if (shop.status === "error") {
    return (
      <Frame>
        <LoadFailed title="We could not load this shop" retry={shop.reload} />
      </Frame>
    );
  }
  if (!shop.data) {
    return (
      <Frame>
        <EmptyState
          icon={MapPin}
          title={`This shop does not deliver to ${address.label}`}
          subtitle="Choose another address, or see the shops that do."
          action={
            <div className="flex flex-col gap-3">
              <Button asChild>
                <Link href="/address">Change address</Link>
              </Button>
              <SeeShops />
            </div>
          }
        />
      </Frame>
    );
  }

  const { name, is_open } = shop.data;
  const parent = pathTo(categories.data ?? [], inside)?.at(-2);
  const oneLevelUp = parent ? `/shops/${id}?in=${parent.id}` : `/shops/${id}`;
  return (
    <Frame
      title={name}
      backHref={inside ? oneLevelUp : "/"}
      onBack={text ? () => setText("") : undefined}
      trailing={
        <Badge variant={is_open ? "open" : "closed"}>
          {is_open ? "Open" : "Closed"}
        </Badge>
      }
    >
      {is_open ? null : (
        <p className="mx-4 rounded-md border border-line bg-surface-1 p-3 text-body-md">
          This shop is closed now. You can look around, but not order.
        </p>
      )}
      <Catalogue
        shopId={id}
        isOpen={is_open}
        inside={inside}
        categories={categories}
        text={text}
        onText={setText}
      />
      <CartBar shopId={id} />
    </Frame>
  );
}

function CartBar({ shopId }: { shopId: string }) {
  const { length } = useCart(shopId).lines;
  if (length === 0) return null;
  return (
    <div className="sticky bottom-[calc(var(--spacing-bottomnav)+env(safe-area-inset-bottom))] z-10 mt-auto p-4">
      <Button asChild className="w-full justify-between">
        <Link href={`/shops/${shopId}/cart`}>
          <ShoppingCart aria-hidden />
          <span className="flex-1 text-left">
            {length} {length === 1 ? "item" : "items"}
          </span>
          View cart
          <ChevronRight aria-hidden />
        </Link>
      </Button>
    </div>
  );
}

type FrameProps = {
  title?: string;
  backHref?: string;
  onBack?: () => void;
  trailing?: ReactNode;
  children: ReactNode;
};

function Frame({
  title = "Shop",
  backHref = "/",
  onBack,
  trailing,
  children,
}: FrameProps) {
  return (
    <>
      <TopBar
        title={title}
        backHref={backHref}
        onBack={onBack}
        trailing={trailing}
      />
      <main className="flex flex-1 flex-col">{children}</main>
    </>
  );
}

function SeeShops() {
  return (
    <Button asChild variant="secondary">
      <Link href="/">See shops near you</Link>
    </Button>
  );
}
