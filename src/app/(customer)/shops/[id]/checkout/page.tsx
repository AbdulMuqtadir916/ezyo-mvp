import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingCards } from "@/components/signed-in";
import { TopBar } from "@/components/top-bar";
import { CheckoutPage } from "./checkout-page";

export const metadata: Metadata = { title: "Checkout" };

export default function Page() {
  return (
    <Suspense
      fallback={
        <>
          <TopBar title="Checkout" isCentered backHref="/" />
          <LoadingCards />
        </>
      }
    >
      <CheckoutPage />
    </Suspense>
  );
}
