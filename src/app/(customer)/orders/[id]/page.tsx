import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingCards } from "@/components/signed-in";
import { ListPage } from "@/components/list-page";
import { OrderPage } from "./order-page";

export const metadata: Metadata = { title: "Your order" };

export default function Page() {
  return (
    <ListPage title="Your order" backHref="/orders" backToLast>
      <Suspense fallback={<LoadingCards />}>
        <OrderPage />
      </Suspense>
    </ListPage>
  );
}
