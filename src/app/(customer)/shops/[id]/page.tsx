import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingCards } from "@/components/signed-in";
import { TopBar } from "@/components/top-bar";
import { ShopPage } from "./shop-page";

export const metadata: Metadata = { title: "Shop" };

export default function Page() {
  return (
    <Suspense
      fallback={
        <>
          <TopBar title="Shop" backHref="/" />
          <LoadingCards />
        </>
      }
    >
      <ShopPage />
    </Suspense>
  );
}
