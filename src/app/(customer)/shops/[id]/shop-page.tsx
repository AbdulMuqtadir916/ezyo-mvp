"use client";

import { ArrowRight, MapPin, Search, Store, X } from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useState, type ComponentProps, type ReactNode } from "react";
import { BarText, BottomBar } from "@/components/bottom-bar";
import { EmptyState } from "@/components/empty-state";
import { LoadFailed, LoadingCards } from "@/components/signed-in";
import { TopBar } from "@/components/top-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SearchBar } from "@/components/ui/search-bar";
import { WithAddress } from "@/components/with-address";
import type { Address } from "@/lib/customer/addresses";
import { isId, loadShop, loadVisibleCategories } from "@/lib/customer/browse";
import { useCart } from "@/lib/customer/cart";
import { formatDistance } from "@/lib/customer/nearby-shops";
import { loadQuote } from "@/lib/customer/quote";
import { formatPaise } from "@/lib/money";
import { pathTo, type Category } from "@/lib/shop/catalogue";
import { useLoad } from "@/lib/use-load";
import { useSettled } from "@/lib/use-settled";
import { cn } from "@/lib/utils";
import { Catalogue } from "./catalogue";

export function ShopPage() {
  const { id } = useParams<{ id: string }>();
  // The open category is in the address bar, so the phone's Back button goes up a level.
  const params = useSearchParams();
  const inside = params.get("in");
  // The search on Home opens a shop with the same words.
  const asked = params.get("q") ?? "";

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
      {(address) => (
        <Shop
          key={`${id} ${asked}`}
          id={id}
          inside={inside}
          asked={asked}
          address={address}
        />
      )}
    </WithAddress>
  );
}

type ShopProps = {
  id: string;
  inside: string | null;
  asked: string;
  address: Address;
};

function Shop({ id, inside, asked, address }: ShopProps) {
  const shop = useLoad(`${id} ${address.id}`, () => loadShop(id, address));
  const categories = useLoad(id, () => loadVisibleCategories(id));

  // A search belongs to the level it was typed in, so leaving that level ends it.
  const [search, setSearch] = useState({
    text: asked,
    isOpen: asked !== "",
    inside,
  });
  const isSearching = search.isOpen && search.inside === inside;
  const text = isSearching ? search.text : "";
  const setText = (next: string) =>
    setSearch({ text: next, isOpen: true, inside });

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

  const { name, is_open, distance_km } = shop.data;
  const path = pathTo(categories.data ?? [], inside);
  const parent = path?.at(-2);
  const stopSearching = () => setSearch({ text: "", isOpen: false, inside });
  const topLevel = (categories.data ?? []).filter((one) => !one.parent_id);
  const oneLevelUp = parent ? `/shops/${id}?in=${parent.id}` : `/shops/${id}`;
  return (
    <Frame
      title={name}
      backHref={inside ? oneLevelUp : "/"}
      onBack={isSearching ? stopSearching : undefined}
      subtitle={
        <span className="flex items-center gap-2">
          <Badge variant={is_open ? "open" : "closed"}>
            {is_open ? "Open" : "Closed"}
          </Badge>
          <span className="flex items-center gap-1">
            <MapPin aria-hidden className="size-4" />
            {formatDistance(distance_km)}
          </span>
        </span>
      }
      trailing={
        <button
          type="button"
          aria-label={isSearching ? "Close search" : "Search in this shop"}
          onClick={() => (isSearching ? stopSearching() : setText(""))}
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-surface-2 outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
        >
          {isSearching ? (
            <X aria-hidden className="size-6" />
          ) : (
            <Search aria-hidden className="size-6" />
          )}
        </button>
      }
      below={
        isSearching ? (
          <div className="px-4 pt-2">
            <SearchBar
              label="Search in this shop"
              autoFocus={!asked}
              value={text}
              maxLength={60}
              onChange={(event) => setText(event.target.value)}
            />
          </div>
        ) : topLevel.length > 0 ? (
          <CategoryChips shopId={id} categories={topLevel} open={path?.[0]} />
        ) : null
      }
    >
      {is_open ? null : (
        <p className="mx-4 mt-4 rounded-md border border-line bg-surface-1 p-3 text-body-md">
          This shop is closed now. You can look around, but not order.
        </p>
      )}
      <Catalogue
        shopId={id}
        isOpen={is_open}
        inside={inside}
        categories={categories}
        text={text}
      />
      <CartBar shopId={id} address={address} />
    </Frame>
  );
}

type CategoryChipsProps = {
  shopId: string;
  categories: Category[];
  open?: Category;
};

function CategoryChips({ shopId, categories, open }: CategoryChipsProps) {
  return (
    <nav aria-label="Categories">
      <ul className="flex scroll-px-4 gap-2 overflow-x-auto px-4 pt-2 pb-1">
        <li>
          <ChipLink href={`/shops/${shopId}`} isOpen={!open}>
            All
          </ChipLink>
        </li>
        {categories.map(({ id, name }) => (
          <li key={id}>
            <ChipLink
              href={`/shops/${shopId}?in=${id}`}
              isOpen={id === open?.id}
            >
              {name}
            </ChipLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

type ChipLinkProps = ComponentProps<typeof Link> & { isOpen: boolean };

function ChipLink({ isOpen, ...props }: ChipLinkProps) {
  return (
    <Link
      aria-current={isOpen || undefined}
      className={cn(
        "flex h-11 items-center rounded-full px-5 text-label-lg whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40",
        isOpen
          ? "theme-navy bg-app font-semibold"
          : "bg-surface-2 text-fg-secondary",
      )}
      {...props}
    />
  );
}

function CartBar({ shopId, address }: { shopId: string; address: Address }) {
  const { lines } = useCart(shopId);
  const cart = JSON.stringify(lines);
  const settled = useSettled(cart);
  const quote = useLoad(
    lines.length > 0 && settled === cart ? `${address.id} ${cart}` : null,
    () => loadQuote(shopId, address.id, lines),
  );
  if (lines.length === 0) return null;
  return (
    <BottomBar className="md:ml-auto md:w-full md:max-w-md">
      <div className="flex items-center gap-4 rounded-xl bg-app p-4 shadow-lg">
        <BarText
          title={`${lines.length} ${lines.length === 1 ? "item" : "items"}`}
          // The cart page says it when the price cannot be loaded.
          note={
            quote.data ? formatPaise(quote.data.items_total) : "In your cart"
          }
        />
        <Button asChild>
          <Link href={`/shops/${shopId}/cart`}>
            View cart
            <ArrowRight aria-hidden />
          </Link>
        </Button>
      </div>
    </BottomBar>
  );
}

type FrameProps = {
  title?: string;
  backHref?: string;
  onBack?: () => void;
  subtitle?: ReactNode;
  trailing?: ReactNode;
  /** Stays at the top, under the title. */
  below?: ReactNode;
  children: ReactNode;
};

function Frame({
  title = "Shop",
  backHref = "/",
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

function SeeShops() {
  return (
    <Button asChild variant="secondary">
      <Link href="/">See shops near you</Link>
    </Button>
  );
}
