"use client";

import { FolderX, PackageX } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { startTransition, useState, type ComponentProps } from "react";
import { EmptyState } from "@/components/empty-state";
import { useToast } from "@/components/toast";
import { TopBar } from "@/components/top-bar";
import { Button } from "@/components/ui/button";
import {
  loadCategories,
  loadItem,
  loadSizeLists,
  pathTo,
  whyNotHere,
  type Item,
} from "@/lib/shop/catalogue";
import { toForm } from "@/lib/shop/edit-item";
import type { MyShop } from "@/lib/shop/my-shop";
import { newItemSaver } from "@/lib/shop/new-item";
import { useLoad } from "@/lib/use-load";
import { useVisit } from "@/lib/use-visit";
import { LoadFailed, LoadingRows, ShopGate } from "../../shop-gate";
import { ItemForm } from "../item-form";
import { levelHref } from "../links";

/**
 * Adds an item to the category in ?in=<category id>, or to the top level. ?copy=<item id>
 * fills the form in with that product.
 */
export function AddItem() {
  const params = useSearchParams();
  const parentId = params.get("in");
  const copyId = params.get("copy");
  const visit = useVisit();

  return (
    <ShopGate
      title="Add item"
      backHref={levelHref(parentId)}
      needs={["catalogue.edit"]}
    >
      {(shop) => (
        <AddItemTo
          // A copy starts with what the product is now. A half-typed new item may stay.
          key={copyId ? `${copyId} ${visit}` : "new"}
          shop={shop}
          parentId={parentId}
          copyId={copyId}
        />
      )}
    </ShopGate>
  );
}

type AddItemToProps = {
  shop: MyShop;
  parentId: string | null;
  copyId: string | null;
};

function AddItemTo({ shop, parentId, copyId }: AddItemToProps) {
  const router = useRouter();
  const showToast = useToast();
  const [added, setAdded] = useState(0);
  const place = useLoad(`${shop.id} ${parentId ?? ""}`, async () => {
    const [categories, sizeLists, original] = await Promise.all([
      loadCategories(shop.id),
      loadSizeLists(shop),
      copyId ? loadItem(shop.id, copyId) : null,
    ]);
    return { path: pathTo(categories, parentId), sizeLists, original };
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
        ) : copyId && !place.data.original?.product_details ? (
          <EmptyState
            icon={PackageX}
            title="This product no longer exists"
            subtitle="Someone may have deleted it."
            action={
              <Button asChild>
                <Link href={levelHref(parentId)}>Back to the list</Link>
              </Button>
            }
          />
        ) : (
          <NewItemForm
            key={`${parentId ?? ""} ${added}`}
            shopId={shop.id}
            path={place.data.path}
            sizeLists={place.data.sizeLists}
            start={
              place.data.original ? copyOf(place.data.original) : undefined
            }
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

function copyOf(original: Item) {
  const { draft, photos } = toForm(original);
  return { draft: { ...draft, name: `${draft.name} (copy)` }, photos };
}

type NewItemFormProps = Pick<
  ComponentProps<typeof ItemForm>,
  "path" | "sizeLists" | "start"
> & {
  shopId: string;
  onSaved: (item: { id: string; name: string; changesLost: boolean }) => void;
};

/** Give it a new key for every item: the id it makes is for one item only. */
function NewItemForm({ shopId, onSaved, path, ...form }: NewItemFormProps) {
  const parent = path.at(-1);
  const [saveItem] = useState(() =>
    newItemSaver({
      shopId,
      parentId: parent?.id ?? null,
      newId: crypto.randomUUID(),
    }),
  );

  return (
    <ItemForm
      {...form}
      shopId={shopId}
      path={path}
      notHere={whyNotHere(parent)}
      onSave={async (item, photos) => onSaved(await saveItem(item, photos))}
    />
  );
}
