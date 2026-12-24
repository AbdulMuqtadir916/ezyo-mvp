import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingCards } from "@/components/signed-in";
import { TopBar } from "@/components/top-bar";
import { CartPage } from "./cart-page";

export const metadata: Metadata = { title: "Your cart" };

export default function Page() {
  return (
    <Suspense
      fallback={
        <>
          <TopBar title="Your cart" isCentered backHref="/" />
          <LoadingCards />
        </>
      }
    >
      <CartPage />
    </Suspense>
  );
}
