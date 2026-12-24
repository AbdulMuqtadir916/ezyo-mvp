import type { Metadata } from "next";
import { TopBar } from "@/components/top-bar";
import { Orders } from "./orders";

export const metadata: Metadata = { title: "Orders" };

export default function OrdersPage() {
  return (
    <>
      <TopBar isNarrow title="Orders" />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col">
        <Orders />
      </main>
    </>
  );
}
