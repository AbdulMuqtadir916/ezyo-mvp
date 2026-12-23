"use client";

import { FolderX } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { startTransition, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { useToast } from "@/components/toast";
import { TopBar } from "@/components/top-bar";
import { Button } from "@/components/ui/button";
import { loadCategories, loadSizeLists, pathTo } from "@/lib/shop/catalogue";
import type { MyShop } from "@/lib/shop/my-shop";
import { useLoad } from "@/lib/use-load";
import { LoadFailed, LoadingRows, ShopGate } from "../../shop-gate";
import { levelHref } from "../links";
import { ItemForm } from "./item-form";

/** Adds an item to the category in ?in=<category id>, or to the top level. */
export function AddItem() {
  const parentId = useSearchParams().get("in");

  return (
    <ShopGate
      title="Add item"
      backHref={levelHref(parentId)}
      needs={["catalogue.edit"]}
    >
      {(shop) => <AddItemTo shop={shop} parentId={parentId} />}
    </ShopGate>
  );
}

function AddItemTo({
  shop,
  parentId,
}: {
  shop: MyShop;
  parentId: string | null;
}) {
  const router = useRouter();
  const showToast = useToast();
  const [added, setAdded] = useState(0);
  const place = useLoad(`${shop.id} ${parentId ?? ""}`, async () => {
    const [categories, sizeLists] = await Promise.all([
      loadCategories(shop.id),
      loadSizeLists(shop),
    ]);
    return { path: pathTo(categories, parentId), sizeLists };
  });

  return (
    <>
      <TopBar title="Add item" backHref={levelHref(parentId)} />
      <main className="flex flex-1 flex-col">
        {place.status === "loading" ? (
          <LoadingRows />
        ) : place.status === "error" ? (
          <LoadFailed
            title="We could not open this form"
            retry={place.reload}
          />
        ) : !place.data.path ? (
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
          <ItemForm
            key={`${parentId ?? ""} ${added}`}
            shopId={shop.id}
            path={place.data.path}
            sizeLists={place.data.sizeLists}
            onSaved={(item) => {
              showToast(
                item.changesLost
                  ? `${item.name} was already saved, without your changes`
                  : `${item.name} added`,
              );
              startTransition(() => {
                // Next.js keeps this page after we leave it. Without a fresh form, the
                // next item would get the id of this one, and never be saved.
                setAdded((count) => count + 1);
                router.replace(`${levelHref(parentId)}#${item.id}`);
              });
            }}
          />
        )}
      </main>
    </>
  );
}
