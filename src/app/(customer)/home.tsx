"use client";

import {
  ChevronDown,
  LocateFixed,
  MapPin,
  Search,
  SearchX,
  Store,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { EmptyState } from "@/components/empty-state";
import { InstallCard } from "@/components/install-card";
import { OfferCard } from "@/components/offer-card";
import { LoadFailed, LoadingCards } from "@/components/signed-in";
import { SimilarNote } from "@/components/similar-note";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SearchBar } from "@/components/ui/search-bar";
import { Skeleton } from "@/components/ui/skeleton";
import { WithPlace } from "@/components/with-place";
import { categoryImage } from "@/lib/customer/category-image";
import {
  formatDistance,
  loadNearbyShops,
  type NearbyShop,
} from "@/lib/customer/nearby-shops";
import {
  changePlace,
  pickPlace,
  placeKey,
  type DeliveryPlace,
} from "@/lib/customer/place";
import { findShopsWith, searchShops } from "@/lib/customer/search";
import {
  kindsOf,
  loadShopKinds,
  type ShopKind,
} from "@/lib/customer/shop-kinds";
import { takeWantsSearch } from "@/lib/customer/wants-search";
import { locate } from "@/lib/locate";
import { useLoad } from "@/lib/use-load";
import { useSettled } from "@/lib/use-settled";
import { cn } from "@/lib/utils";
import { HomeFooter } from "./home-footer";
import { HomeHeader, WelcomeHeader } from "./home-header";

export function Home() {
  // It outlives the way to the location page: a kind tapped before stays chosen.
  const [wanted, setWanted] = useState<ShopKind | null>(null);
  return (
    <WithPlace frame={Welcome} start={<Start onWant={setWanted} />}>
      {(place) => (
        <Shops
          key={placeKey(place)}
          place={place}
          wanted={wanted}
          onWant={setWanted}
        />
      )}
    </WithPlace>
  );
}

/** While it is not known yet where to deliver. */
function Welcome({ children }: { children: ReactNode }) {
  return (
    <>
      <WelcomeHeader />
      <Page>{children}</Page>
    </>
  );
}

type StartProps = { onWant: (kind: ShopKind) => void };

/** For someone who did not say yet where to deliver. Everything here leads to that. */
function Start({ onWant }: StartProps) {
  const kinds = useLoad("kinds", loadShopKinds);
  return (
    <>
      <WelcomeHeader />
      <Page fields={<StartFields />}>
        <div className="flex flex-col gap-5 py-4">
          {kinds.status === "error" ? (
            <div className="flex flex-col items-center gap-2 px-4">
              <p role="alert" className="text-body-md text-fg-secondary">
                We could not load the categories.
              </p>
              <Button variant="tertiary" size="md" onClick={kinds.reload}>
                Try again
              </Button>
            </div>
          ) : (
            <Categories>
              {kinds.data?.map((kind) => (
                <li key={kind.id}>
                  <Link
                    href="/location"
                    onClick={() => onWant(kind)}
                    className={TILE}
                  >
                    <TileContent kind={kind} />
                  </Link>
                </li>
              )) ?? <LoadingTiles />}
            </Categories>
          )}
          <div className="flex flex-col gap-4 border-t border-line px-4 pt-5">
            <NearMe />
          </div>
        </div>
      </Page>
    </>
  );
}

const FIELD =
  "flex h-12 min-w-0 items-center gap-2 rounded-full bg-app px-4 text-body-md outline-none focus-visible:ring-2 focus-visible:ring-primary-500 md:h-13";

function StartFields() {
  return (
    <div className="theme-light mt-3 flex flex-col gap-3 max-md:col-span-2 md:mt-6 md:max-w-2xl md:flex-row md:self-start">
      <Link href="/location" className={cn(FIELD, "md:w-72")}>
        <MapPin aria-hidden className="size-5 shrink-0 text-fg-brand" />
        <span className="min-w-0 flex-1 truncate">
          Enter your delivery location
        </span>
        <ChevronDown
          aria-hidden
          className="size-5 shrink-0 text-fg-secondary"
        />
      </Link>
      <Link href="/location?for=search" className={cn(FIELD, "md:flex-1")}>
        <Search aria-hidden className="size-5 shrink-0 text-fg-secondary" />
        <span className="min-w-0 flex-1 truncate text-fg-secondary">
          Search for shops or items
        </span>
      </Link>
    </div>
  );
}

function NearMe() {
  const [isLocating, setLocating] = useState(false);
  const [problem, setProblem] = useState<string>();

  async function showNearMe() {
    setLocating(true);
    setProblem(undefined);
    try {
      // The shops then take the place of all this.
      void pickPlace({ ...(await locate()), area: "" });
    } catch (reason) {
      setProblem(
        `${(reason as Error).message} Enter your delivery location instead.`,
      );
    } finally {
      setLocating(false);
    }
  }

  return (
    <OfferCard
      icon={MapPin}
      title="See the shops near you"
      text="Share your location, and we show the shops that deliver to you."
    >
      <Button
        size="md"
        className="self-start"
        loading={isLocating}
        onClick={() => void showNearMe()}
      >
        <LocateFixed aria-hidden />
        Use my current location
      </Button>
      {problem ? (
        <p role="alert" className="text-label-sm text-error">
          {problem}
        </p>
      ) : null}
    </OfferCard>
  );
}

type PageProps = {
  /** Under the words at the top. */
  fields?: ReactNode;
  children: ReactNode;
};

/** The navy top that scrolls away, with the white page over its end. */
function Page({ fields, children }: PageProps) {
  return (
    <main className="flex flex-1 flex-col">
      <div className="theme-navy -mt-px bg-app pb-7">
        <div className="mx-auto max-w-6xl">
          <div
            className={cn(
              "grid grid-cols-[1fr_auto] items-center gap-x-2 px-4 md:pb-6",
              fields && "pb-6 md:pt-4 md:pb-8",
            )}
          >
            <div className={cn("min-w-0", fields && "md:self-end")}>
              <h1 className="text-heading-xl md:text-display">
                Stop calling.
                <span className="block text-fg-brand">Start ordering.</span>
              </h1>
              <p className="mt-3 text-body-md text-fg-secondary md:text-body-lg">
                Order from local shops, no calls needed.
              </p>
            </div>
            <Image
              src="/hero.webp"
              alt=""
              width={256}
              height={256}
              unoptimized
              priority
              className={cn(
                "size-42 shrink-0 md:size-64",
                fields && "md:row-span-2",
              )}
            />
            {fields}
          </div>
        </div>
      </div>
      <div className="relative -mt-7 flex flex-1 flex-col rounded-t-2xl bg-app pt-3">
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col">
          {children}
          <HomeFooter />
        </div>
      </div>
    </main>
  );
}

type ShopsProps = {
  place: DeliveryPlace;
  wanted: ShopKind | null;
  onWant: (kind: ShopKind | null) => void;
};

function Shops({ place, wanted, onWant }: ShopsProps) {
  const shops = useLoad(placeKey(place), () => loadNearbyShops(place));
  const [text, setText] = useState("");
  const isSearching = text.trim() !== "";

  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (takeWantsSearch()) search.current?.focus();
  }, []);

  function content() {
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
          subtitle="Try another place, or come back soon."
          action={
            <Button asChild>
              <Link href={changePlace(place)}>
                Change {place.id ? "address" : "location"}
              </Link>
            </Button>
          }
        />
      );
    }
    return isSearching ? (
      <Found shops={shops.data} text={text.trim()} />
    ) : (
      <Browse shops={shops.data} wanted={wanted} onWant={onWant} />
    );
  }

  return (
    <>
      <HomeHeader place={place} shops={shops.data}>
        <SearchBar
          ref={search}
          label="Search for shops or items"
          value={text}
          maxLength={60}
          onChange={(event) => setText(event.target.value)}
        />
      </HomeHeader>
      {isSearching ? (
        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col">
          {content()}
        </main>
      ) : (
        <Page>{content()}</Page>
      )}
    </>
  );
}

type BrowseProps = Pick<ShopsProps, "wanted" | "onWant"> & {
  shops: NearbyShop[];
};

function Browse({ shops, wanted, onWant }: BrowseProps) {
  const kinds = kindsOf(shops);
  // Undefined when no shop near this place is of this kind.
  const chosen = wanted && kinds.find(({ id }) => id === wanted.id);

  return (
    <div className="flex flex-col gap-5 py-4">
      <Categories>
        {[null, ...kinds].map((one) => (
          <li key={one?.id ?? ""}>
            <button
              type="button"
              aria-pressed={one === chosen}
              onClick={() => onWant(one)}
              className={TILE}
            >
              <TileContent kind={one} isChosen={one === chosen} />
            </button>
          </li>
        ))}
      </Categories>
      <div className="flex flex-col gap-4 border-t border-line px-4 pt-5">
        <InstallCard why="Open your shops with one tap." />
        {chosen ? (
          <ShopsIn shops={shops} kind={chosen} onWant={onWant} />
        ) : wanted ? (
          <ShopsWith shops={shops} wanted={wanted} />
        ) : (
          <ShopList title="Shops near you" shops={shops} />
        )}
      </div>
    </div>
  );
}

type ShopListProps = { title: string; shops: NearbyShop[]; more?: ReactNode };

function ShopList({ title, shops, more }: ShopListProps) {
  return (
    <>
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2 className="text-heading-lg">{title}</h2>
        {more}
      </div>
      <ShopGrid shops={shops} />
    </>
  );
}

type ShopsInProps = Pick<BrowseProps, "shops" | "onWant"> & {
  kind: ShopKind;
};

function ShopsIn({ shops, kind, onWant }: ShopsInProps) {
  const shown = shops.filter((shop) => shop.category_id === kind.id);
  return (
    <ShopList
      title={`Shops near you (${shown.length})`}
      shops={shown}
      more={
        <Button
          variant="tertiary"
          size="md"
          className="-mr-4 px-4"
          onClick={() => onWant(null)}
        >
          View all
        </Button>
      }
    />
  );
}

type ShopsWithProps = { shops: NearbyShop[]; wanted: ShopKind };

/** No shop is of this kind. Another one can have it all the same: a grocery sells dairy. */
function ShopsWith({ shops, wanted }: ShopsWithProps) {
  const ids = shops.map((shop) => shop.id);
  const found = useLoad(`${ids.join()} ${wanted.id}`, () =>
    findShopsWith(ids, wanted),
  );
  if (found.status === "loading") return <LoadingCards />;
  if (found.status === "error") {
    return (
      <LoadFailed
        title={`We could not look for ${wanted.name}`}
        retry={found.reload}
      />
    );
  }

  const having = shops.filter((shop) => found.data.has(shop.id));
  const others = shops.filter((shop) => !found.data.has(shop.id));
  return (
    <>
      {having.length > 0 ? (
        <ShopList
          title={`${wanted.name} near you (${having.length})`}
          shops={having}
        />
      ) : (
        <p
          role="status"
          className="rounded-md border border-line bg-surface-1 p-3 text-body-md"
        >
          No shop near you has “{wanted.name}” yet. Here are the others.
        </p>
      )}
      {others.length > 0 ? (
        <ShopList
          title={having.length > 0 ? "Other shops near you" : "Shops near you"}
          shops={others}
        />
      ) : null}
    </>
  );
}

function Categories({ children }: { children: ReactNode }) {
  return (
    <section aria-labelledby="by-category">
      <h2 id="by-category" className="text-center text-heading-md">
        Shop by category
      </h2>
      <ul className="mx-auto mt-2 flex w-fit max-w-full scroll-px-4 gap-3 overflow-x-auto max-md:mx-0 md:gap-6 px-4 py-1">
        {children}
      </ul>
    </section>
  );
}

/** For a button or a link with TileContent in it. */
const TILE = "group flex w-19 flex-col items-center gap-1.5 outline-none";

function LoadingTiles() {
  return (
    <>
      <li className="sr-only">
        <span role="status">Loading</span>
      </li>
      {Array.from({ length: 7 }, (_, index) => (
        <li key={index} aria-hidden className={TILE}>
          <Skeleton className="size-16 rounded-md" />
          <Skeleton className="h-4 w-14" />
        </li>
      ))}
    </>
  );
}

type TileContentProps = {
  /** Null stands for all of them. */
  kind: ShopKind | null;
  isChosen?: boolean;
};

function TileContent({ kind, isChosen = false }: TileContentProps) {
  const image = kind && categoryImage(kind.name, kind.image_url);
  return (
    <>
      <span
        className={cn(
          "flex size-16 items-center justify-center overflow-hidden rounded-md border bg-surface-2 p-1.5 group-focus-visible:ring-2",
          isChosen && "border-primary-500 bg-primary-50",
        )}
      >
        {image ? (
          <Image
            src={image}
            alt=""
            width={52}
            height={52}
            unoptimized
            className="size-full rounded-sm object-cover"
          />
        ) : (
          <Store aria-hidden className="size-7" />
        )}
      </span>
      <span
        className={cn(
          "line-clamp-2 text-label-md wrap-anywhere",
          isChosen ? "font-bold" : "text-fg-secondary",
        )}
      >
        {kind?.name ?? "All"}
      </span>
    </>
  );
}

function Found({ shops, text }: { shops: NearbyShop[]; text: string }) {
  const settled = useSettled(text);
  const search = useLoad(
    `${shops.map((shop) => shop.id).join()} ${settled}`,
    () => searchShops(shops, settled),
  );

  if (search.status === "loading") return <LoadingCards />;
  if (search.status === "error") {
    return <LoadFailed title="We could not search" retry={search.reload} />;
  }
  const { found, onlySimilar } = search.data;
  if (found.size === 0) {
    return (
      <EmptyState
        icon={SearchX}
        title="Nothing found"
        subtitle={`No shop or item near you matches “${settled}”.`}
      />
    );
  }
  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-heading-lg">
          {found.size} {found.size === 1 ? "shop" : "shops"} found
        </h1>
        {onlySimilar ? <SimilarNote text={settled} /> : null}
      </div>
      <ShopGrid
        shops={shops.filter((shop) => found.has(shop.id))}
        selling={found}
        text={settled}
      />
    </div>
  );
}

type ShopGridProps = {
  shops: NearbyShop[];
  /** What each shop sells that fits the search. */
  selling?: Map<string, string | undefined>;
  text?: string;
};

function ShopGrid({ shops, selling, text = "" }: ShopGridProps) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4">
      {shops.map((shop) => {
        const item = selling?.get(shop.id);
        return (
          <li key={shop.id}>
            <ShopCard
              shop={shop}
              item={item}
              // The shop opens with the same search, so the item is right there.
              query={item ? `?q=${encodeURIComponent(text)}` : ""}
            />
          </li>
        );
      })}
    </ul>
  );
}

type ShopCardProps = { shop: NearbyShop; item?: string; query: string };

function ShopCard({ shop, item, query }: ShopCardProps) {
  const image = categoryImage(shop.category, shop.category_image_url);
  return (
    <Link
      href={`/shops/${shop.id}${query}`}
      className="flex h-full flex-col overflow-hidden rounded-xl border border-line bg-surface-1 outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
    >
      <span className="relative flex h-28 items-center md:h-40 justify-center bg-surface-2">
        {image ? (
          <Image
            src={image}
            alt=""
            width={200}
            height={200}
            unoptimized
            className={cn(
              "size-full object-cover",
              !shop.is_open && "opacity-50",
            )}
          />
        ) : (
          <Store aria-hidden className="size-10" />
        )}
        <Badge
          variant={shop.is_open ? "open" : "closed"}
          className="absolute top-2 left-2"
        >
          {shop.is_open ? "Open" : "Closed"}
        </Badge>
      </span>
      <span className="flex flex-col gap-0.5 p-3">
        <span className="line-clamp-2 text-heading-sm">{shop.name}</span>
        <span className="line-clamp-2 text-body-sm text-fg-secondary">
          {shop.category}
        </span>
        {item ? (
          <span className="line-clamp-2 text-body-sm">Sells {item}</span>
        ) : null}
        <span className="mt-1 flex items-center gap-1 text-body-sm text-fg-secondary">
          <MapPin aria-hidden className="size-4" />
          {formatDistance(shop.distance_km)}
        </span>
      </span>
    </Link>
  );
}
