"use client";

import { Shapes, Store } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { EmptyState } from "@/components/empty-state";
import { useToast } from "@/components/toast";
import { ListPage } from "@/components/list-page";
import { Button } from "@/components/ui/button";
import { loadShopCategories } from "@/lib/admin/categories";
import { loadAdminShops } from "@/lib/admin/shops";
import { adminLinks } from "@/lib/shop/ezyo-list";
import { useLoad } from "@/lib/use-load";
import { useVisit } from "@/lib/use-visit";
import { AdminList } from "../admin-list";
import { ShopForm } from "./shop-form";

const LIST = "/admin/shops";

/** ?add opens the form for a new shop, ?id=<id> the one of a shop in the list. */
export function Shops() {
  const params = useSearchParams();
  const router = useRouter();
  const showToast = useToast();
  const visit = useVisit();
  const loaded = useLoad("shops", async () => {
    const [shops, categories] = await Promise.all([
      loadAdminShops(),
      loadShopCategories(),
    ]);
    return { shops, categories };
  });
  const openedId = params.get("id");
  const opened = loaded.data?.shops.find(({ id }) => id === openedId);
  // A hidden one is only for a shop that has it already.
  const categories = loaded.data?.categories.filter(
    ({ id, is_hidden }) => !is_hidden || id === opened?.shop_category_id,
  );

  // A shop needs a category. Shops that are there already have one.
  if (categories?.length === 0 && params.has("add")) {
    return (
      <ListPage title="Add shop" backHref={LIST}>
        <EmptyState
          icon={Shapes}
          title="Add a category first"
          subtitle="Every shop is in a category, and none is shown yet."
          action={
            <Button asChild>
              <Link href="/admin/catalogue">Shop categories</Link>
            </Button>
          }
        />
      </ListPage>
    );
  }
  if (categories && (params.has("add") || opened)) {
    return (
      <ShopForm
        key={`${openedId} ${visit}`}
        shop={opened}
        categories={categories}
        backHref={LIST}
        onDone={(message, id) => {
          showToast(message);
          loaded.reload();
          // A new shop goes on with choosing its items.
          router.replace(opened ? LIST : adminLinks(id).choose);
        }}
      />
    );
  }
  if (loaded.data && openedId && !opened) {
    return (
      <ListPage title="Shops" backHref={LIST}>
        <EmptyState
          icon={Store}
          title="This shop does not exist"
          subtitle="Check the link, or look for it in the list."
          action={
            <Button asChild>
              <Link href={LIST}>All shops</Link>
            </Button>
          }
        />
      </ListPage>
    );
  }
  return (
    <AdminList
      title="Shops"
      backHref="/admin"
      backToLast
      things="shops"
      icon={Store}
      loaded={
        loaded.status === "ready"
          ? { ...loaded, data: loaded.data.shops }
          : loaded
      }
      addLabel="Add shop"
      onAdd={() => router.push(`${LIST}?add`)}
      onOpen={({ id }) => router.push(`${LIST}?id=${id}`)}
      row={({ name, category, owner }) => ({
        title: name,
        text: [category.name, owner.name, owner.phone]
          .filter(Boolean)
          .join(" · "),
      })}
    />
  );
}
