"use client";

import { Lock } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import type { ShopPermission } from "@/lib/shop/my-shop";
import { MainPage } from "./main-page";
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
    <ShopGate frame={MainPage} title="My shop" backHref="/" needs={anyJob}>
      {(shop) =>
        shop.can("orders.view") ? (
          <Orders key={shop.id} shop={shop} />
        ) : (
          <>
            <MainPage title="My shop" subtitle={shop.name}>
              <EmptyState
                icon={Lock}
                title="You can't see orders"
                subtitle={`Ask the owner of ${shop.name} if you need to.`}
              />
            </MainPage>
            <ShopNav shop={shop} current="/shop" />
          </>
        )
      }
    </ShopGate>
  );
}
