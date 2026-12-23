"use client";

import { PackageX } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { EmptyState } from "@/components/empty-state";
import { useToast } from "@/components/toast";
import { TopBar } from "@/components/top-bar";
import { Button } from "@/components/ui/button";
import {
  loadCategories,
  loadItem,
  loadItems,
  loadSizeLists,
  pathTo,
  photosOf,
  whyNotChange,
} from "@/lib/shop/catalogue";
import { saveEdit, toForm } from "@/lib/shop/edit-item";
import type { MyShop } from "@/lib/shop/my-shop";
import { deleteUnusedPhotos } from "@/lib/shop/photos";
import { useLoad } from "@/lib/use-load";
import { useVisit } from "@/lib/use-visit";
import { LoadFailed, LoadingRows, ShopGate } from "../../shop-gate";
import { ItemForm } from "../item-form";
import { levelHref } from "../links";

/** Changes the item in ?item=<item id>. */
export function EditItem() {
  const id = useSearchParams().get("item") ?? "";
  // Every visit starts with what is saved now, never with what was typed last time.
  const visit = useVisit();

  return (
    <ShopGate
      title="Edit item"
      backHref={levelHref(null)}
      needs={["catalogue.edit"]}
    >
      {(shop) => <EditItemOf key={`${id} ${visit}`} shop={shop} id={id} />}
    </ShopGate>
  );
}

function EditItemOf({ shop, id }: { shop: MyShop; id: string }) {
  const router = useRouter();
  const showToast = useToast();
  const { status, data, reload } = useLoad(id, async () => {
    const [item, categories, sizeLists] = await Promise.all([
      loadItem(shop.id, id),
      loadCategories(shop.id),
      loadSizeLists(shop),
    ]);
    if (!item) return null;
    const level = await loadItems(shop.id, item.parent_id);
    return {
      item,
      sizeLists,
      path: pathTo(categories, item.parent_id) ?? [],
      notHere: whyNotChange(categories, item, level.length === 1),
    };
  });
  const back = levelHref(data?.item.parent_id ?? null);

  return (
    <>
      <TopBar title="Edit item" backHref={back} />
      <main className="flex flex-1 flex-col">
        {status === "loading" ? (
          <LoadingRows />
        ) : status === "error" ? (
          <LoadFailed title="We could not open this item" retry={reload} />
        ) : !data ? (
          <EmptyState
            icon={PackageX}
            title="This item no longer exists"
            subtitle="Someone may have deleted it."
            action={
              <Button asChild>
                <Link href={back}>All products</Link>
              </Button>
            }
          />
        ) : (
          <ItemForm
            editing
            shopId={shop.id}
            path={data.path}
            sizeLists={data.sizeLists}
            notHere={data.notHere}
            start={toForm(data.item)}
            onSave={async (item, photos) => {
              await saveEdit(shop.id, id, item, photos);
              void deleteUnusedPhotos(photosOf(data.item));
              showToast(`${item.name} saved`);
              router.replace(`${back}#${id}`);
            }}
          />
        )}
      </main>
    </>
  );
}
