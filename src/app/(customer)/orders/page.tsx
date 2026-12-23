import { ReceiptText } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import { TopBar } from "@/components/top-bar";

export const metadata: Metadata = { title: "Orders" };

export default function OrdersPage() {
  return (
    <>
      <TopBar title="Orders" />
      <main className="flex flex-1 flex-col">
        <EmptyState
          icon={ReceiptText}
          title="No orders yet"
          subtitle="Your orders will show up here."
        />
      </main>
    </>
  );
}
