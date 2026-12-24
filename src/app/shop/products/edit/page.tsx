import type { Metadata } from "next";
import { Suspense } from "react";
import { ListPage } from "@/components/list-page";
import { LoadingRows } from "../../shop-gate";
import { EditItem } from "./edit-item";

export const metadata: Metadata = { title: "Edit item" };

export default function EditItemPage() {
  return (
    <Suspense
      fallback={
        <ListPage title="Edit item" backHref="/shop/products">
          <LoadingRows />
        </ListPage>
      }
    >
      <EditItem />
    </Suspense>
  );
}
