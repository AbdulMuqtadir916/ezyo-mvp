"use client";

import { ClipboardList, Lock } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { ShoppingSwitch } from "@/components/shopping-switch";
import { TopBar } from "@/components/top-bar";
import type { ShopPermission } from "@/lib/shop/my-shop";
import { ShopGate } from "./shop-gate";

// Everyone with a job in the shop lands here, so any permission opens it.
const anyJob: ShopPermission[] = [
  "orders.view",
  "orders.accept",
  "orders.update",
  "catalogue.edit",
  "stock.edit",
];

export function ShopHome() {
  return (
    <ShopGate title="My shop" backHref="/" needs={anyJob}>
      {(shop) => (
        <>
          <TopBar title={shop.name} />
          <ShoppingSwitch current="/shop" />
          <main className="flex flex-1 flex-col">
            {shop.can("orders.view") ? (
              <EmptyState
                icon={ClipboardList}
                title="No orders yet"
                subtitle="New orders for your shop will show up here."
              />
            ) : (
              <EmptyState
                icon={Lock}
                title="You can't see orders"
                subtitle={`Ask the owner of ${shop.name} if you need to.`}
              />
            )}
          </main>
        </>
      )}
    </ShopGate>
  );
}
