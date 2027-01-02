"use client";

import {
  ArrowUpDown,
  ChevronRight,
  EllipsisVertical,
  Folder,
  FolderX,
  Package,
  Plus,
  Tag,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Breadcrumb } from "@/components/breadcrumb";
import { CARD_LINK } from "@/components/card";
import { EmptyState } from "@/components/empty-state";
import { WidePage } from "@/components/list-page";
import { useToast } from "@/components/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  isOutOfStock,
  loadCategories,
  loadItems,
  pathTo,
  priceLine,
  type Item,
} from "@/lib/shop/catalogue";
import { loadFilling, SELLER_LINKS } from "@/lib/shop/ezyo-list";
import { saveOrder } from "@/lib/shop/manage";
import type { MyShop } from "@/lib/shop/my-shop";
import { photoUrl } from "@/lib/shop/photos";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";
import { LoadFailed, LoadingRows, ShopGate } from "../shop-gate";
import { ShopNav } from "../shop-nav";
import { FillCards, ListCard } from "./fill-cards";
import { ItemSheet } from "./item-sheet";
import { addItemHref, levelHref } from "./links";
import { ReorderLevel } from "./reorder-list";

/** One level of the shop's catalogue. ?in=<category id> says which. */
export function Products() {
  const parentId = useSearchParams().get("in");

  return (
    <ShopGate
      frame={WidePage}
      title="Products"
      backHref="/shop"
      needs={["catalogue.edit", "stock.edit"]}
    >
      {(shop) => <Level key={parentId ?? ""} shop={shop} parentId={parentId} />}
    </ShopGate>
  );
}

function Level({ shop, parentId }: { shop: MyShop; parentId: string | null }) {
  const showToast = useToast();
  const [opened, setOpened] = useState<{ item: Item; button: Element }>();
  const [sorting, setSorting] = useState<Item[]>();
  const level = useLoad(`${shop.id} ${parentId ?? ""}`, async () => {
    const [categories, items] = await Promise.all([
      loadCategories(shop.id),
      loadItems(shop.id, parentId),
    ]);
    // Only an empty shop needs to know what waits. The page also works without it.
    const filling =
      items.length === 0 && !parentId && shop.can("catalogue.edit")
        ? await loadFilling(shop.id).catch(() => undefined)
        : undefined;
    return { categories, path: pathTo(categories, parentId), items, filling };
  });
  const items = level.data?.items;
  const canEdit = shop.can("catalogue.edit");
  const filling = level.data?.filling;
  const waiting = filling?.waiting ?? 0;

  // After adding or editing an item, the address ends in its id. Scroll to it once.
  useEffect(() => {
    const { hash, pathname, search } = window.location;
    const saved = items?.find((item) => `#${item.id}` === hash);
    if (!saved) return;
    document.getElementById(saved.id)?.scrollIntoView({ block: "center" });
    window.history.replaceState(null, "", pathname + search);
  }, [items]);

  const path = level.data?.path;
  const parent = path?.at(-1);
  const title = parent?.name ?? "Products";

  // It ends when the list is loaded again, so the old order does not flash by.
  if (sorting && sorting === items) {
    return (
      <ReorderLevel
        title={title}
        items={items}
        onSave={async (order) => {
          await saveOrder(shop.id, parentId, order);
          showToast("Order saved");
          level.reload();
        }}
        onCancel={() => setSorting(undefined)}
      />
    );
  }

  return (
    <>
      <WidePage
        title={title}
        backHref={parent ? levelHref(parent.parent_id) : "/shop"}
        trailing={
          path && canEdit ? (
            <Button asChild size="md">
              <Link href={addItemHref(parentId)}>
                <Plus aria-hidden />
                Add item
              </Link>
            </Button>
          ) : null
        }
      >
        {level.status === "loading" ? (
          <LoadingRows />
        ) : level.status === "error" ? (
          <LoadFailed
            title="We could not load your products"
            retry={level.reload}
          />
        ) : !level.data.path ? (
          <EmptyState
            icon={FolderX}
            title="This category no longer exists"
            subtitle="Someone may have deleted it."
            action={
              <Button asChild>
                <Link href={levelHref(null)}>All products</Link>
              </Button>
            }
          />
        ) : (
          <>
            <div className="flex items-start justify-between gap-3 px-4 pt-1">
              <Breadcrumb
                top="Products"
                path={level.data.path}
                href={levelHref}
              />
              {canEdit && level.data.items.length > 1 ? (
                <Button
                  variant="tertiary"
                  size="md"
                  className="-mr-4 ml-auto px-4"
                  onClick={() => setSorting(level.data.items)}
                >
                  <ArrowUpDown aria-hidden />
                  Reorder
                </Button>
              ) : null}
            </div>
            {waiting > 0 ? (
              filling?.canChoose ? (
                <div className="px-4 pt-3">
                  <ListCard isEmpty={false} href={SELLER_LINKS.choose} />
                </div>
              ) : null
            ) : canEdit && !parentId ? (
              <FillCards
                shopId={shop.id}
                links={SELLER_LINKS}
                className="flex flex-col gap-3 px-4 pt-3 empty:hidden"
              />
            ) : null}
            {waiting > 0 ? (
              <EmptyState
                icon={Tag}
                title={
                  waiting === 1
                    ? "Your item needs a price first"
                    : `Your ${waiting} items need a price first`
                }
                subtitle="They show up here, and customers can see them, once they have one."
                action={
                  <Button asChild>
                    <Link href={SELLER_LINKS.prices}>Fill in the prices</Link>
                  </Button>
                }
              />
            ) : level.data.items.length === 0 ? (
              <EmptyState
                icon={Package}
                title="Nothing here yet"
                subtitle={
                  canEdit
                    ? "Add a category, such as Vegetables, or a product."
                    : "Products show up here once someone adds them."
                }
              />
            ) : (
              <ul className="grid gap-3 p-4 pt-3 sm:grid-cols-2 lg:grid-cols-3">
                {level.data.items.map((item) => (
                  <li key={item.id} id={item.id}>
                    <Row
                      item={item}
                      // A category has no stock, so staff who only change stock just open it.
                      onActions={
                        canEdit || item.product_details
                          ? (button) => setOpened({ item, button })
                          : undefined
                      }
                    />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </WidePage>
      <ShopNav shop={shop} current="/shop/products" />
      {opened ? (
        <ItemSheet
          shop={shop}
          {...opened}
          holdsItems={
            level.data?.categories.some(
              (one) => one.id === opened.item.id && one.child_kind !== "empty",
            ) ?? false
          }
          // Another item may be open by the time a slow change is done.
          onClose={() => setOpened((now) => (now === opened ? undefined : now))}
          onChanged={level.reload}
        />
      ) : null}
    </>
  );
}

type RowProps = {
  item: Item;
  /** Gets the button that was tapped. */
  onActions?: (button: Element) => void;
};

function Row({ item, onActions }: RowProps) {
  const product = item.product_details;
  const Icon = product ? Package : Folder;
  const main = cn(
    CARD_LINK,
    "flex min-w-0 flex-1 items-center gap-3 self-stretch rounded-xl p-3 text-left",
  );
  const content = (
    <>
      {item.image_urls[0] ? (
        <Image
          src={photoUrl(item.image_urls[0])}
          alt=""
          width={56}
          height={56}
          unoptimized
          className="size-14 shrink-0 rounded-md object-cover"
        />
      ) : (
        <span
          className={cn(
            "flex size-14 shrink-0 items-center justify-center rounded-md bg-surface-2",
            !product && "bg-primary-50 text-fg-brand",
          )}
        >
          <Icon aria-hidden className="size-6" />
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <span className="line-clamp-2 text-heading-sm">{item.name}</span>
        <span className="text-body-md text-fg-secondary">
          {product ? priceLine(product) : "Category"}
        </span>
        {item.is_hidden || (product && isOutOfStock(product)) ? (
          <span className="flex gap-2">
            {item.is_hidden ? <Badge variant="closed">Hidden</Badge> : null}
            {product && isOutOfStock(product) ? (
              <Badge variant="outOfStock">Out of stock</Badge>
            ) : null}
          </span>
        ) : null}
      </span>
    </>
  );

  return (
    <div className="flex h-full min-h-20 items-center rounded-xl bg-app">
      {product ? (
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={(event) => onActions?.(event.currentTarget)}
          className={cn(main, "pr-4")}
        >
          {content}
          <EllipsisVertical aria-hidden className="size-5 shrink-0" />
        </button>
      ) : (
        <>
          <Link href={levelHref(item.id)} className={main}>
            {content}
            <ChevronRight aria-hidden className="size-5 shrink-0" />
          </Link>
          {onActions ? (
            <button
              type="button"
              aria-haspopup="dialog"
              aria-label={`Change ${item.name}`}
              onClick={(event) => onActions(event.currentTarget)}
              className={cn(
                CARD_LINK,
                "flex size-12 shrink-0 items-center justify-center rounded-full",
              )}
            >
              <EllipsisVertical aria-hidden className="size-5" />
            </button>
          ) : null}
        </>
      )}
    </div>
  );
}
