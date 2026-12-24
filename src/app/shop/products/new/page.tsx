import type { Metadata } from "next";
import { Suspense } from "react";
import { ListPage } from "@/components/list-page";
import { LoadingRows } from "../../shop-gate";
import { AddItem } from "./add-item";

export const metadata: Metadata = { title: "Add item" };

export default function AddItemPage() {
  return (
    <Suspense
      fallback={
        <ListPage title="Add item" backHref="/shop/products">
          <LoadingRows />
        </ListPage>
      }
    >
      <AddItem />
    </Suspense>
  );
}
