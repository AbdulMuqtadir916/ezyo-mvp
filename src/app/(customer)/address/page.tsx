import type { Metadata } from "next";
import { Suspense } from "react";
import { ListPage } from "@/components/list-page";
import { LoadingCards } from "@/components/signed-in";
import { Addresses } from "./addresses";

export const metadata: Metadata = { title: "Deliver to" };

export default function AddressPage() {
  return (
    <ListPage title="Deliver to" backHref="/" backToLast>
      {/* The URL says whether an order waits for the address. */}
      <Suspense fallback={<LoadingCards />}>
        <Addresses />
      </Suspense>
    </ListPage>
  );
}
