import type { Metadata } from "next";
import { Suspense } from "react";
import { ListPage } from "@/components/list-page";
import { LoadingRows } from "../shop-gate";
import { Staff } from "./staff";

export const metadata: Metadata = { title: "Staff" };

export default function StaffPage() {
  return (
    <Suspense
      fallback={
        <ListPage title="Staff" backHref="/shop/manage">
          <LoadingRows />
        </ListPage>
      }
    >
      <Staff />
    </Suspense>
  );
}
