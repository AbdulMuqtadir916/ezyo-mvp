import type { Metadata } from "next";
import { Suspense } from "react";
import { ListPage } from "@/components/list-page";
import { LoadingRows } from "../../shop-gate";
import { SellerChooseItems } from "./seller-choose-items";

export const metadata: Metadata = { title: "Choose items" };

export default function SellerChooseItemsPage() {
  return (
    <Suspense
      fallback={
        <ListPage title="Choose items" backHref="/shop/products">
          <LoadingRows />
        </ListPage>
      }
    >
      <SellerChooseItems />
    </Suspense>
  );
}
