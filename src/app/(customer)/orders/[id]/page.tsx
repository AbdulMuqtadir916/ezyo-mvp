import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingCards } from "@/components/signed-in";
import { TopBar } from "@/components/top-bar";
import { OrderPage } from "./order-page";

export const metadata: Metadata = { title: "Your order" };

export default function Page() {
  return (
    <>
      <TopBar title="Your order" backHref="/orders" />
      <main className="flex flex-1 flex-col">
        <Suspense fallback={<LoadingCards />}>
          <OrderPage />
        </Suspense>
      </main>
    </>
  );
}
