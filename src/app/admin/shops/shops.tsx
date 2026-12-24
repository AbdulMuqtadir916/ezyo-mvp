"use client";

import { Store } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { EmptyState } from "@/components/empty-state";
import { useToast } from "@/components/toast";
import { TopBar } from "@/components/top-bar";
import { Button } from "@/components/ui/button";
import { loadShopCategories } from "@/lib/admin/categories";
import { loadAdminShops } from "@/lib/admin/shops";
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

  if (loaded.data && (params.has("add") || opened)) {
    return (
      <ShopForm
        key={`${openedId} ${visit}`}
        shop={opened}
        categories={loaded.data.categories}
        backHref={LIST}
        onDone={(message) => {
          showToast(message);
          loaded.reload();
          router.replace(LIST);
        }}
      />
    );
  }
  if (loaded.data && openedId && !opened) {
    return (
      <>
        <TopBar title="Shops" backHref={LIST} />
        <main className="flex flex-1 flex-col">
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
        </main>
      </>
    );
  }
  return (
    <AdminList
      title="Shops"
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
