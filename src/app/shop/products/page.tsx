import type { Metadata } from "next";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { LoadingRows } from "../shop-gate";
import { Products } from "./products";

export const metadata: Metadata = { title: "Products" };

export default function ProductsPage() {
  return (
    <Suspense
      fallback={
        <>
          <TopBar title="Products" backHref="/shop" />
          <LoadingRows />
        </>
      }
    >
      <Products />
    </Suspense>
  );
}
