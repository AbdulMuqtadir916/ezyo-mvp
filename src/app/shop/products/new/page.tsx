import type { Metadata } from "next";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { LoadingRows } from "../../shop-gate";
import { AddItem } from "./add-item";

export const metadata: Metadata = { title: "Add item" };

export default function AddItemPage() {
  return (
    <Suspense
      fallback={
        <>
          <TopBar title="Add item" backHref="/shop/products" />
          <LoadingRows />
        </>
      }
    >
      <AddItem />
    </Suspense>
  );
}
