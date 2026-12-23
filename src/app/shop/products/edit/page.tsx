import type { Metadata } from "next";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { LoadingRows } from "../../shop-gate";
import { EditItem } from "./edit-item";

export const metadata: Metadata = { title: "Edit item" };

export default function EditItemPage() {
  return (
    <Suspense
      fallback={
        <>
          <TopBar title="Edit item" backHref="/shop/products" />
          <LoadingRows />
        </>
      }
    >
      <EditItem />
    </Suspense>
  );
}
