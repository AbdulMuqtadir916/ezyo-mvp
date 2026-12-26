"use client";

import { MapPin, Search, X } from "lucide-react";
import Link from "next/link";
import { useState, type ComponentProps } from "react";
import { BottomBar } from "@/components/bottom-bar";
import { Badge } from "@/components/ui/badge";
import { SearchBar } from "@/components/ui/search-bar";
import { WithPlace } from "@/components/with-place";
import { isId, loadShop, loadVisibleCategories } from "@/lib/customer/browse";
import { formatDistance } from "@/lib/customer/nearby-shops";
import { placeKey, type DeliveryPlace } from "@/lib/customer/place";
import { pathTo, type Category } from "@/lib/shop/catalogue";
import { useLoad } from "@/lib/use-load";
import { usePageUrl } from "@/lib/use-page-url";
import { cn } from "@/lib/utils";
import { CartBar } from "./cart-bar";
import { Catalogue } from "./catalogue";
import { ClosedNotice, Frame, NoPage, NoShop } from "./frame";

export function ShopPage() {
  const { params, search } = usePageUrl<{ id: string }>();
  const { id } = params;
  // The open category is in the address bar, so the phone's Back button goes up a level.
  const inside = search.get("in");
  // The search on Home opens a shop with the same words.
  const asked = search.get("q") ?? "";

  if (!isId(id) || (inside && !isId(inside))) {
    return <NoPage />;
  }
  return (
    <WithPlace frame={Frame}>
      {(place) => (
        <Shop
          key={`${id} ${asked}`}
          id={id}
          inside={inside}
          asked={asked}
          place={place}
        />
      )}
    </WithPlace>
  );
}

type ShopProps = {
  id: string;
  inside: string | null;
  asked: string;
  place: DeliveryPlace;
};

function Shop({ id, inside, asked, place }: ShopProps) {
  const shop = useLoad(`${id} ${placeKey(place)}`, () => loadShop(id, place));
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

  if (!shop.data) {
    return <NoShop shop={shop} place={place} frame={Frame} />;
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
      {is_open ? null : <ClosedNotice />}
      <Catalogue
        shopId={id}
        isOpen={is_open}
        inside={inside}
        categories={categories}
        text={text}
      />
      <BottomBar className="md:ml-auto md:w-full md:max-w-md">
        <CartBar shopId={id} place={place} />
      </BottomBar>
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
