import type { Metadata } from "next";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { LoadingRows } from "./shop-gate";
import { ShopHome } from "./shop-home";

export const metadata: Metadata = { title: "My shop" };

export default function ShopPage() {
  return (
    <Suspense
      fallback={
        <>
          <TopBar title="My shop" backHref="/" />
          <LoadingRows />
        </>
      }
    >
      <ShopHome />
    </Suspense>
  );
}
