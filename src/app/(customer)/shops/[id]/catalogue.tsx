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
import { useState, type ReactNode } from "react";
import { useAuth } from "@/components/auth-provider";
import { EmptyState } from "@/components/empty-state";
import { LoadFailed, LoadingCards } from "@/components/signed-in";
import { SimilarNote } from "@/components/similar-note";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RoundButton, Stepper } from "@/components/ui/stepper";
import {
  loadAllProducts,
  loadLevel,
  loadRecentlyOrdered,
  searchProducts,
  withRecent,
  type ShopItem,
} from "@/lib/customer/browse";
import {
  linesOf,
  MOST_OF_ONE,
  useCart,
  type CartLine,
} from "@/lib/customer/cart";
import { cardPrice } from "@/lib/customer/price";
import { formatPaise } from "@/lib/money";
import {
  isOutOfStock,
  pathTo,
  type Category,
  type ProductDetails,
} from "@/lib/shop/catalogue";
import { photoUrl } from "@/lib/shop/photos";
import { useLoad, type Loaded } from "@/lib/use-load";
import { useSettled } from "@/lib/use-settled";
import { cn } from "@/lib/utils";
import { PickSheet } from "./pick-sheet";

/** The rest is one tap away, so the shop's own items stay in reach. */
const FIRST_RECENT = 4;

type CatalogueProps = {
  shopId: string;
  /** A closed shop takes no orders, so nothing can go into the cart. */
  isOpen: boolean;
  inside: string | null;
  categories: Loaded<Category[]>;
  /** What is typed in the search bar. */
  text: string;
};

export function Catalogue({
  shopId,
  isOpen,
  inside,
  categories,
  text,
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

function Grid({ children }: { children: ReactNode }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4">
      {children}
    </ul>
  );
}

type CountedGridProps = {
  count: number;
  note?: ReactNode;
  children: ReactNode;
};

function CountedGrid({ count, note, children }: CountedGridProps) {
  return (
    <div className="flex flex-col gap-3 p-4">
      <div role="status" className="flex flex-col gap-1">
        {note}
        <p className="text-body-md text-fg-secondary">
          {count} {count === 1 ? "item" : "items"}
        </p>
      </div>
      <Grid>{children}</Grid>
    </div>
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
  const { profile } = useAuth();
  // Both at once, so nothing moves under a finger.
  const level = useLoad(path && `${profile?.id} ${shopId} ${inside}`, () =>
    withRecent(
      inside ? loadLevel(shopId, inside) : loadAllProducts(shopId, categories),
      profile && !inside
        ? loadRecentlyOrdered(profile.id, shopId)
        : Promise.resolve([]),
    ),
  );

  const allItems = (
    <Button asChild>
      <Link href={`/shops/${shopId}`}>See all items</Link>
    </Button>
  );

  if (!path) {
    return (
      <EmptyState
        icon={Package}
        title="This category is not available"
        subtitle="The shop may have moved or hidden it."
        action={allItems}
      />
    );
  }

  return (
    <>
      {path.length > 1 ? <Trail shopId={shopId} path={path} /> : null}
      {level.status === "loading" ? (
        <LoadingCards />
      ) : level.status === "error" ? (
        <LoadFailed
          title="We could not load these items"
          retry={level.reload}
        />
      ) : level.data.items.length === 0 ? (
        <EmptyState
          icon={Package}
          title="Nothing here yet"
          subtitle="The shop has not added items here."
          action={inside ? allItems : undefined}
        />
      ) : (
        <>
          {level.data.recent.length > 0 ? (
            <>
              <RecentlyOrdered
                items={level.data.recent}
                shopId={shopId}
                isOpen={isOpen}
              />
              <h2 className="-mb-3 px-4 pt-4 text-heading-lg">All items</h2>
            </>
          ) : null}
          <CountedGrid count={level.data.items.length}>
            {level.data.items.map((item) => (
              <li key={item.id}>
                {item.product_details ? (
                  <ProductCard item={item} shopId={shopId} isOpen={isOpen} />
                ) : (
                  <CategoryCard item={item} shopId={shopId} />
                )}
              </li>
            ))}
          </CountedGrid>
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
    <section
      aria-label="Recently ordered"
      className="flex flex-col gap-3 px-4 pt-4"
    >
      <h2 className="text-heading-lg">Recently ordered</h2>
      <Grid>
        {items.slice(0, showsAll ? undefined : FIRST_RECENT).map((item) => (
          <li key={item.id}>
            <ProductCard item={item} shopId={shopId} isOpen={isOpen} />
          </li>
        ))}
      </Grid>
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
    <nav aria-label="Where you are" className="px-4 pt-2 -mb-3">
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
  // The search looks at the names of the categories too. They can change while someone is on
  // another page.
  const key = JSON.stringify([shopId, text, categories]);
  const found = useLoad(text ? key : null, () =>
    searchProducts(shopId, text, categories),
  );

  if (found.status === "loading") return <LoadingCards />;
  if (found.status === "error") {
    return <LoadFailed title="We could not search" retry={found.reload} />;
  }
  const { products, onlySimilar } = found.data;
  if (products.length === 0) {
    return (
      <EmptyState
        icon={SearchX}
        title="No items found"
        subtitle={`Nothing in this shop matches “${text}”.`}
      />
    );
  }

  return (
    <CountedGrid
      count={products.length}
      note={onlySimilar ? <SimilarNote text={text} /> : null}
    >
      {products.map((item) => (
        <li key={item.id}>
          <ProductCard
            item={item}
            shopId={shopId}
            isOpen={isOpen}
            where={pathTo(categories, item.parent_id)
              ?.map((category) => category.name)
              .join(" › ")}
          />
        </li>
      ))}
    </CountedGrid>
  );
}

const CARD =
  "flex h-full flex-col overflow-hidden rounded-xl border border-line bg-surface-1";

function CategoryCard({ item, shopId }: { item: ShopItem; shopId: string }) {
  return (
    <Link
      href={`/shops/${shopId}?in=${item.id}`}
      className={cn(
        CARD,
        "outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40",
      )}
    >
      <Photo item={item} />
      <span className="flex flex-1 items-center gap-1 p-3">
        <span className="min-w-0 flex-1 text-heading-sm wrap-anywhere">
          {item.name}
        </span>
        <ChevronRight aria-hidden className="size-5 shrink-0" />
      </span>
    </Link>
  );
}

type ProductCardProps = {
  item: ShopItem;
  shopId: string;
  isOpen: boolean;
  where?: string;
};

/** Leads to the page of the product. The plus is the quick way into the cart. */
export function ProductCard({ item, shopId, isOpen, where }: ProductCardProps) {
  const cart = useCart(shopId);
  const product = item.product_details;
  if (!product) return null;
  const out = isOutOfStock(product);
  const lines = linesOf(cart.lines, item);
  const picked = out ? "" : pickedText(product, lines);
  const { unit, price, isFrom, mrp, percentOff } = cardPrice(product);

  return (
    <div
      className={cn(
        CARD,
        // The link covers the card, and the plus lies on top of it.
        "relative isolate has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-primary-500/40",
      )}
    >
      <div className="relative">
        <Photo item={item} isDim={out} />
        {out ? (
          <Badge variant="outOfStock" className="absolute top-2 left-2">
            Out of stock
          </Badge>
        ) : percentOff > 0 ? (
          <Badge variant="discount" className="absolute top-2 left-2">
            −{percentOff}%
          </Badge>
        ) : null}
        {isOpen && !out ? (
          <div className="absolute right-2 bottom-2 z-10">
            <AddToCart
              item={item}
              product={product}
              lines={lines}
              setLine={cart.setLine}
            />
          </div>
        ) : null}
      </div>
      <div className="flex flex-col p-3">
        <span className="line-clamp-2 text-heading-sm">
          <Link
            href={`/shops/${shopId}/products/${item.id}`}
            className="outline-none after:absolute after:inset-0"
          >
            {item.name}
          </Link>
        </span>
        {where ? (
          <span className="line-clamp-2 text-body-sm text-fg-secondary">
            {where}
          </span>
        ) : null}
        <span className="text-body-sm text-fg-secondary">{unit}</span>
        <span className="mt-1 flex flex-wrap items-baseline gap-x-2">
          <span
            className={cn(
              "text-heading-sm",
              out ? "text-fg-secondary" : "text-fg-brand",
            )}
          >
            {isFrom ? "from " : ""}
            {formatPaise(price)}
          </span>
          {mrp ? (
            <span className="text-body-sm text-fg-secondary">
              <span className="sr-only">MRP </span>
              <s>{formatPaise(mrp)}</s>
            </span>
          ) : null}
        </span>
        {picked ? (
          <span className="text-body-sm text-fg-brand">In cart: {picked}</span>
        ) : null}
      </div>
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
  product: ProductDetails;
  lines: CartLine[];
  setLine: (line: CartLine) => void;
};

function AddToCart({ item, product, lines, setLine }: AddToCartProps) {
  const [picking, setPicking] = useState(false);

  if (product.variant_mode === "none") {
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
          productId={item.id}
          name={item.name}
          product={product}
          lines={lines}
          onPick={setLine}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </>
  );
}

function Photo({ item, isDim }: { item: ShopItem; isDim?: boolean }) {
  const [path] = item.image_urls;
  const Icon = item.product_details ? Package : LayoutGrid;
  return (
    <span className="flex h-32 items-center justify-center bg-surface-2 md:h-40">
      {path ? (
        <Image
          src={photoUrl(path)}
          alt=""
          width={200}
          height={128}
          unoptimized
          className={cn("size-full object-cover", isDim && "opacity-50")}
        />
      ) : (
        <Icon aria-hidden className={cn("size-9", isDim && "opacity-50")} />
      )}
    </span>
  );
}
