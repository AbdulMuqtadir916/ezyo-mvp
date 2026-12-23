import { ClipboardList } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { TopBar } from "@/components/top-bar";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "My shop" };

export default function ShopPage() {
  return (
    <>
      <TopBar
        title="My shop"
        trailing={
          <Button asChild variant="secondary" size="md">
            <Link href="/shop/products">Products</Link>
          </Button>
        }
      />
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
