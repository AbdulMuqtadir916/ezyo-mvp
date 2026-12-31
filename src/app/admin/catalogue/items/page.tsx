import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingRows } from "@/app/shop/shop-gate";
import { WidePage } from "@/components/list-page";
import { EzyoItems } from "./items";

export const metadata: Metadata = { title: "Items" };

export default function ItemsPage() {
  return (
    <Suspense
      fallback={
        <WidePage title="Items" backHref="/admin">
          <LoadingRows />
        </WidePage>
      }
    >
      <EzyoItems />
    </Suspense>
  );
}
