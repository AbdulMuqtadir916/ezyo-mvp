import type { Metadata } from "next";
import { Suspense } from "react";
import { ListPage } from "@/components/list-page";
import { LoadingRows } from "@/app/shop/shop-gate";
import { AdminChooseItems } from "./admin-choose-items";

export const metadata: Metadata = { title: "Choose items" };

export default function AdminChooseItemsPage() {
  return (
    <Suspense
      fallback={
        <ListPage title="Choose items" backHref="/admin/shops">
          <LoadingRows />
        </ListPage>
      }
    >
      <AdminChooseItems />
    </Suspense>
  );
}
