"use client";

import { ChevronRight, Folder, FolderX, Package, Plus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { EmptyState } from "@/components/empty-state";
import { TopBar } from "@/components/top-bar";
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
import type { MyShop } from "@/lib/shop/my-shop";
import { photoUrl } from "@/lib/shop/photos";
import { useLoad } from "@/lib/use-load";
import { LoadFailed, LoadingRows, ShopGate } from "../shop-gate";
import { addItemHref, levelHref } from "./links";

/** One level of the shop's catalogue. ?in=<category id> says which. */
export function Products() {
  const parentId = useSearchParams().get("in");

  return (
    <ShopGate
      title="Products"
      backHref="/shop"
      needs={["catalogue.edit", "stock.edit"]}
    >
      {(shop) => <Level shop={shop} parentId={parentId} />}
    </ShopGate>
  );
}

function Level({ shop, parentId }: { shop: MyShop; parentId: string | null }) {
  const level = useLoad(`${shop.id} ${parentId ?? ""}`, async () => {
    const [categories, items] = await Promise.all([
      loadCategories(shop.id),
      loadItems(shop.id, parentId),
    ]);
    return { path: pathTo(categories, parentId), items };
  });
  const items = level.data?.items;

  // After adding an item, the address ends in its id. Scroll to it once.
  useEffect(() => {
    const { hash, pathname, search } = window.location;
    const added = items?.find((item) => `#${item.id}` === hash);
    if (!added) return;
    document.getElementById(added.id)?.scrollIntoView({ block: "center" });
    window.history.replaceState(null, "", pathname + search);
  }, [items]);

  const parent = level.data?.path?.at(-1);
  const addItem = (
    <Button asChild size="md">
      <Link href={addItemHref(parentId)}>
        <Plus aria-hidden />
        Add item
      </Link>
    </Button>
  );

  return (
    <>
      <TopBar
        title={parent?.name ?? "Products"}
        backHref={parent ? levelHref(parent.parent_id) : "/shop"}
        trailing={
          level.data?.path && shop.can("catalogue.edit") ? addItem : null
        }
      />
      <main className="flex flex-1 flex-col">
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
        ) : level.data.items.length === 0 ? (
          <EmptyState
            icon={Package}
            title="Nothing here yet"
            subtitle={
              shop.can("catalogue.edit")
                ? "Add a category, such as Vegetables, or a product."
                : "Products show up here once someone adds them."
            }
          />
        ) : (
          <ul className="flex flex-col gap-3 p-4 pb-24">
            {level.data.items.map((item) => (
              <li key={item.id} id={item.id}>
                <Row item={item} />
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}

function Row({ item }: { item: Item }) {
  const product = item.product_details;
  const Icon = product ? Package : Folder;
  const look =
    "flex min-h-20 items-center gap-3 rounded-lg border border-line bg-surface-1 p-3";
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
        <span className="flex size-14 shrink-0 items-center justify-center rounded-md bg-surface-2">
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
      {product ? null : (
        <ChevronRight aria-hidden className="size-5 shrink-0" />
      )}
    </>
  );

  return product ? (
    <div className={look}>{content}</div>
  ) : (
    <Link href={levelHref(item.id)} className={look}>
      {content}
    </Link>
  );
}
