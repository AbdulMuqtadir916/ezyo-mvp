import { ClipboardList } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import { TopBar } from "@/components/top-bar";

export const metadata: Metadata = { title: "My shop" };

export default function ShopPage() {
  return (
    <>
      <TopBar title="My shop" />
      <main className="flex flex-1 flex-col">
        <EmptyState
          icon={ClipboardList}
          title="No orders yet"
          subtitle="New orders for your shop will show up here."
        />
      </main>
    </>
  );
}
