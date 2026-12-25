import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingCards } from "@/components/signed-in";
import { Frame } from "../../frame";
import { ProductPage } from "./product-page";

export const metadata: Metadata = { title: "Product" };

export default function Page() {
  return (
    <Suspense
      fallback={
        <Frame>
          <LoadingCards />
        </Frame>
      }
    >
      <ProductPage />
    </Suspense>
  );
}
