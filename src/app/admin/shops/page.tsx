import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingRows } from "@/app/shop/shop-gate";
import { TopBar } from "@/components/top-bar";
import { Shops } from "./shops";

export const metadata: Metadata = { title: "Shops" };

export default function ShopsPage() {
  return (
    <Suspense
      fallback={
        <>
          <TopBar title="Shops" backHref="/admin" />
          <LoadingRows />
        </>
      }
    >
      <Shops />
    </Suspense>
  );
}
