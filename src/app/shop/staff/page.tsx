import type { Metadata } from "next";
import { Suspense } from "react";
import { TopBar } from "@/components/top-bar";
import { LoadingRows } from "../shop-gate";
import { Staff } from "./staff";

export const metadata: Metadata = { title: "Staff" };

export default function StaffPage() {
  return (
    <Suspense
      fallback={
        <>
          <TopBar title="Staff" backHref="/shop/more" />
          <LoadingRows />
        </>
      }
    >
      <Staff />
    </Suspense>
  );
}
