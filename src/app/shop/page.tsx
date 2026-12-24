import type { Metadata } from "next";
import { Suspense } from "react";
import { MainPage } from "./main-page";
import { LoadingRows } from "./shop-gate";
import { ShopHome } from "./shop-home";

export const metadata: Metadata = { title: "My shop" };

export default function ShopPage() {
  return (
    <Suspense
      fallback={
        <MainPage title="My shop" backHref="/">
          <LoadingRows />
        </MainPage>
      }
    >
      <ShopHome />
    </Suspense>
  );
}
