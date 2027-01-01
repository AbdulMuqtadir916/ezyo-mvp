import type { Metadata } from "next";
import { Suspense } from "react";
import { ListPage } from "@/components/list-page";
import { LoadingRows } from "@/app/shop/shop-gate";
import { AdminPriceItems } from "./admin-price-items";

export const metadata: Metadata = { title: "Needs a price" };

export default function AdminPriceItemsPage() {
  return (
    <Suspense
      fallback={
        <ListPage title="Needs a price" backHref="/admin/shops">
          <LoadingRows />
        </ListPage>
      }
    >
      <AdminPriceItems />
    </Suspense>
  );
}
