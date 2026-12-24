import type { Metadata } from "next";
import { TopBar } from "@/components/top-bar";
import { Orders } from "./orders";

export const metadata: Metadata = { title: "Orders" };

export default function OrdersPage() {
  return (
    <>
      <TopBar title="Orders" />
      <main className="flex flex-1 flex-col">
        <Orders />
      </main>
    </>
  );
}
