import type { Metadata } from "next";
import { Suspense } from "react";
import { ListPage } from "@/components/list-page";
import { LoadingCards } from "@/components/signed-in";
import { NewAddress } from "./new-address";

export const metadata: Metadata = { title: "Add address" };

export default function NewAddressPage() {
  return (
    <ListPage title="Add address" backHref="/address" backToLast>
      {/* The URL says whether an order waits for the address. */}
      <Suspense fallback={<LoadingCards />}>
        <NewAddress />
      </Suspense>
    </ListPage>
  );
}
