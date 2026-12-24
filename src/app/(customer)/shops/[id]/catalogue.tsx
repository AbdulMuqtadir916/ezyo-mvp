"use client";

import {
  ChevronRight,
  LayoutGrid,
  Package,
  Pencil,
  Plus,
  SearchX,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { EmptyState } from "@/components/empty-state";
import { LoadFailed, LoadingCards } from "@/components/signed-in";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SearchBar } from "@/components/ui/search-bar";
import { RoundButton, Stepper } from "@/components/ui/stepper";
import {
  loadLevel,
  loadRecentlyOrdered,
  searchProducts,
  type ShopItem,
} from "@/lib/customer/browse";
import { MOST_OF_ONE, useCart, type CartLine } from "@/lib/customer/cart";
import {
  isOutOfStock,
  pathTo,
  priceLine,
  type Category,
  type ProductDetails,
} from "@/lib/shop/catalogue";
import { photoUrl } from "@/lib/shop/photos";
import { useLoad, type Loaded } from "@/lib/use-load";
import { cn } from "@/lib/utils";
import { PickSheet } from "./pick-sheet";

/** The rest is one tap away, so the shop's own items stay in reach. */
const FIRST_RECENT = 3;

type CatalogueProps = {
  shopId: string;
  /** A closed shop takes no orders, so nothing can go into the cart. */
  isOpen: boolean;
  inside: string | null;
  categories: Loaded<Category[]>;
  /** What is typed in the search bar. */
  text: string;
  onText: (text: string) => void;
};

export function Catalogue({
  shopId,
  isOpen,
  inside,
  categories,
  text,
  onText,
}: CatalogueProps) {
  const wanted = useSettled(text.trim());

  if (categories.status === "loading") return <LoadingCards />;
  if (categories.status === "error") {
    return (
      <LoadFailed
        title="We could not load this shop's items"
        retry={categories.reload}
      />
    );
  }

  return (
    <>
      <div className="px-4 pt-3">
        <SearchBar
          label="Search in this shop"
          value={text}
          maxLength={60}
          onChange={(event) => onText(event.target.value)}
        />
      </div>
      {text.trim() ? (
        <Results
          shopId={shopId}
          isOpen={isOpen}
          text={wanted}
          categories={categories.data}
        />
      ) : (
        <Level
          shopId={shopId}
          isOpen={isOpen}
          inside={inside}
          categories={categories.data}
        />
      )}
    </>
  );
}

type LevelProps = {
  shopId: string;
  isOpen: boolean;
  inside: string | null;
  categories: Category[];
};

function Level({ shopId, isOpen, inside, categories }: LevelProps) {
  const path = pathTo(categories, inside);
  const items = useLoad(path && `${shopId} ${inside}`, () =>
    loadLevel(shopId, inside),
  );
  const { profile } = useAuth();
  const isFirstPage = path?.length === 0;
  const recent = useLoad(
    isFirstPage ? `${profile?.id} ${shopId}` : null,
    async () => (profile ? loadRecentlyOrdered(profile.id, shopId) : []),
  );
  // Both at once, so nothing moves under a finger. Without the recent ones the shop still opens.
  const isLoading =
    items.status === "loading" || (isFirstPage && recent.status === "loading");

  if (!path) {
    return (
      <EmptyState
        icon={Package}
        title="This category is not available"
        subtitle="The shop may have moved or hidden it."
      />
    );
  }

  return (
    <>
      {path.length > 0 ? <Trail shopId={shopId} path={path} /> : null}
      {isLoading ? (
        <LoadingCards />
      ) : items.status === "error" ? (
        <LoadFailed
          title="We could not load these items"
          retry={() => {
            items.reload();
            recent.reload();
          }}
        />
      ) : items.data.length === 0 ? (
        <EmptyState
          icon={Package}
          title="Nothing here yet"
          subtitle="The shop has not added items here."
        />
      ) : (
        <>
          {recent.data?.length ? (
            <>
              <RecentlyOrdered
                items={recent.data}
                shopId={shopId}
                isOpen={isOpen}
              />
              <h2 className="px-4 pt-4 pb-1 text-heading-lg">All items</h2>
            </>
          ) : null}
          <ul
            className={cn("flex flex-col p-4", recent.data?.length && "pt-0")}
          >
            {items.data.map((item) => (
              <li key={item.id} className="border-b border-line last:border-0">
                {item.product_details ? (
                  <ProductRow item={item} shopId={shopId} isOpen={isOpen} />
                ) : (
                  <CategoryRow item={item} shopId={shopId} />
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

type RecentlyOrderedProps = {
  items: ShopItem[];
  shopId: string;
  isOpen: boolean;
};

function RecentlyOrdered({ items, shopId, isOpen }: RecentlyOrderedProps) {
  const [showsAll, setShowsAll] = useState(false);

  return (
    <section aria-label="Recently ordered" className="flex flex-col px-4 pt-4">
      <h2 className="pb-1 text-heading-lg">Recently ordered</h2>
      <ul className="flex flex-col">
        {items.slice(0, showsAll ? undefined : FIRST_RECENT).map((item) => (
          <li key={item.id} className="border-b border-line last:border-0">
            <ProductRow item={item} shopId={shopId} isOpen={isOpen} />
          </li>
        ))}
      </ul>
      {items.length > FIRST_RECENT ? (
        <Button
          variant="tertiary"
          size="md"
          className="-ml-4 self-start px-4"
          onClick={() => setShowsAll(!showsAll)}
        >
          {showsAll ? "Show less" : `Show all ${items.length}`}
        </Button>
      ) : null}
    </section>
  );
}

function Trail({ shopId, path }: { shopId: string; path: Category[] }) {
  return (
    <nav aria-label="Where you are" className="px-4 pt-1">
      <ol className="flex flex-wrap items-center text-body-md">
        <li>
          <Link
            href={`/shops/${shopId}`}
            className="flex min-h-11 items-center text-fg-secondary"
          >
            All items
          </Link>
        </li>
        {path.map((category, index) => (
          <li key={category.id} className="flex items-center">
            <ChevronRight
              aria-hidden
              className="mx-1 size-4 text-fg-secondary"
            />
            {index === path.length - 1 ? (
              <span aria-current="page" className="font-semibold">
                {category.name}
              </span>
            ) : (
              <Link
                href={`/shops/${shopId}?in=${category.id}`}
                className="flex min-h-11 items-center text-fg-secondary"
              >
                {category.name}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

type ResultsProps = {
  shopId: string;
  isOpen: boolean;
  text: string;
  categories: Category[];
};

function Results({ shopId, isOpen, text, categories }: ResultsProps) {
  const found = useLoad(text ? `${shopId} ${text}` : null, () =>
    searchProducts(shopId, text),
  );

  if (found.status === "loading") return <LoadingCards />;
  if (found.status === "error") {
    return <LoadFailed title="We could not search" retry={found.reload} />;
  }
  if (found.data.length === 0) {
    return (
      <EmptyState
        icon={SearchX}
        title="No items found"
        subtitle={`Nothing in this shop matches “${text}”.`}
      />
    );
  }

  return (
    <ul aria-label="Items found" className="flex flex-col p-4">
      {found.data.map((item) => (
        <li key={item.id} className="border-b border-line last:border-0">
          <ProductRow
            item={item}
            shopId={shopId}
            isOpen={isOpen}
            where={pathTo(categories, item.parent_id)
              ?.map((category) => category.name)
              .join(" › ")}
          />
        </li>
      ))}
    </ul>
  );
}

function CategoryRow({ item, shopId }: { item: ShopItem; shopId: string }) {
  return (
    <Link
      href={`/shops/${shopId}?in=${item.id}`}
      className="flex min-h-22 items-center gap-3 rounded-md py-2 outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
    >
      <Photo item={item} />
      <span className="min-w-0 flex-1 text-heading-sm">{item.name}</span>
      <ChevronRight aria-hidden className="size-6 shrink-0" />
    </Link>
  );
}

type ProductRowProps = {
  item: ShopItem;
  shopId: string;
  isOpen: boolean;
  where?: string;
};

function ProductRow({ item, shopId, isOpen, where }: ProductRowProps) {
  const cart = useCart(shopId);
  const product = item.product_details;
  if (!product) return null;
  const out = isOutOfStock(product);
  // The shop can sell a product another way after it was picked.
  const lines = cart.lines.filter(
    (line) => line.productId === item.id && line.mode === product.variant_mode,
  );
  const picked = out ? "" : pickedText(product, lines);

  return (
    <div className="flex min-h-22 items-center gap-3 py-2">
      <div
        className={cn(
          "flex min-w-0 flex-1 items-center gap-3",
          out && "opacity-50",
        )}
      >
        <Photo item={item} />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="line-clamp-2 text-heading-sm">{item.name}</span>
          {where ? (
            <span className="truncate text-body-sm text-fg-secondary">
              {where}
            </span>
          ) : null}
          <span className="text-heading-sm">{priceLine(product)}</span>
          {picked ? (
            <span className="text-body-sm text-primary-500">
              In cart: {picked}
            </span>
          ) : null}
        </div>
      </div>
      {out ? (
        <Badge variant="outOfStock">Out of stock</Badge>
      ) : isOpen ? (
        <AddToCart item={item} lines={lines} setLine={cart.setLine} />
      ) : null}
    </div>
  );
}

/** Sizes and weights, such as "M × 2, L × 1" or "0.75 kg". The stepper shows a plain count. */
function pickedText(product: ProductDetails, lines: CartLine[]): string {
  if (product.weight_config) {
    return lines
      .map((line) => `${line.amount} ${product.weight_config?.unit}`)
      .join(", ");
  }
  return product.size_variant
    .flatMap((size) => {
      const line = lines.find((one) => one.sizeId === size.id);
      return line ? `${size.label} × ${line.amount}` : [];
    })
    .join(", ");
}

type AddToCartProps = {
  item: ShopItem;
  lines: CartLine[];
  setLine: (line: CartLine) => void;
};

function AddToCart({ item, lines, setLine }: AddToCartProps) {
  const [picking, setPicking] = useState(false);

  if (item.product_details?.variant_mode === "none") {
    const count = lines[0]?.amount ?? 0;
    const setCount = (amount: number) =>
      setLine({ productId: item.id, sizeId: null, mode: "none", amount });
    return (
      <Stepper
        label={item.name}
        value={count || null}
        onLess={() => setCount(count - 1)}
        onMore={count < MOST_OF_ONE ? () => setCount(count + 1) : undefined}
      />
    );
  }

  return (
    <>
      <RoundButton
        label={`${lines.length > 0 ? "Change" : "Add"} ${item.name}`}
        icon={lines.length > 0 ? Pencil : Plus}
        onClick={() => setPicking(true)}
      />
      {picking ? (
        <PickSheet
          item={item}
          lines={lines}
          onPick={setLine}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </>
  );
}

function Photo({ item }: { item: ShopItem }) {
  const [path] = item.image_urls;
  if (path) {
    return (
      <Image
        src={photoUrl(path)}
        alt=""
        width={72}
        height={72}
        unoptimized
        className="size-18 shrink-0 rounded-md object-cover"
      />
    );
  }
  const Icon = item.product_details ? Package : LayoutGrid;
  return (
    <span className="flex size-18 shrink-0 items-center justify-center rounded-md bg-surface-2">
      <Icon aria-hidden className="size-6" />
    </span>
  );
}

/** The text once typing pauses, so a search does not run for every letter. */
function useSettled(text: string) {
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), 300);
    return () => clearTimeout(timer);
  }, [text]);
  return settled;
}
