import type { Metadata } from "next";
import { Suspense } from "react";
import { ListPage } from "@/components/list-page";
import { LoadingRows } from "../../shop-gate";
import { SellerPriceItems } from "./seller-price-items";

export const metadata: Metadata = { title: "Needs a price" };

export default function SellerPriceItemsPage() {
  return (
    <Suspense
      fallback={
        <ListPage title="Needs a price" backHref="/shop/products">
          <LoadingRows />
        </ListPage>
      }
    >
      <SellerPriceItems />
    </Suspense>
  );
}
