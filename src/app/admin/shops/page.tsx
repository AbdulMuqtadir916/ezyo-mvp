import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingRows } from "@/app/shop/shop-gate";
import { WidePage } from "@/components/list-page";
import { Shops } from "./shops";

export const metadata: Metadata = { title: "Shops" };

export default function ShopsPage() {
  return (
    <Suspense
      fallback={
        <WidePage title="Shops" backHref="/admin">
          <LoadingRows />
        </WidePage>
      }
    >
      <Shops />
    </Suspense>
  );
}
