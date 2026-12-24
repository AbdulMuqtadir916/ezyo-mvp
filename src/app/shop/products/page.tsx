import type { Metadata } from "next";
import { Suspense } from "react";
import { WidePage } from "@/components/list-page";
import { LoadingRows } from "../shop-gate";
import { Products } from "./products";

export const metadata: Metadata = { title: "Products" };

export default function ProductsPage() {
  return (
    <Suspense
      fallback={
        <WidePage title="Products" backHref="/shop">
          <LoadingRows />
        </WidePage>
      }
    >
      <Products />
    </Suspense>
  );
}
