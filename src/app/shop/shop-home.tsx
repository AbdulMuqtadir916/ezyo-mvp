"use client";

import { Lock } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { ShoppingSwitch } from "@/components/shopping-switch";
import { TopBar } from "@/components/top-bar";
import type { ShopPermission } from "@/lib/shop/my-shop";
import { Orders } from "./orders";
import { ShopGate } from "./shop-gate";
import { ShopNav } from "./shop-nav";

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
      {(shop) =>
        shop.can("orders.view") ? (
          <Orders key={shop.id} shop={shop} />
        ) : (
          <>
            <TopBar title={shop.name} />
            <ShoppingSwitch current="/shop" />
            <main className="flex flex-1 flex-col">
              <EmptyState
                icon={Lock}
                title="You can't see orders"
                subtitle={`Ask the owner of ${shop.name} if you need to.`}
              />
            </main>
            <ShopNav shop={shop} current="/shop" />
          </>
        )
      }
    </ShopGate>
  );
}
