"use client";

import { AlertsCard } from "@/components/alerts-card";
import { InstallCard } from "@/components/install-card";
import { ListPage } from "@/components/list-page";
import { LogOutButton, Person } from "@/components/person";
import { ShopGate } from "../shop-gate";
import { ShopNav } from "../shop-nav";

/** Who is logged in on the seller screens, and the way out. */
export function ShopProfile() {
  return (
    <ShopGate title="Profile" backHref="/shop" needs="everyone">
      {(shop) => (
        <>
          <ListPage title="Profile">
            <div className="flex flex-col gap-4 p-4">
              <Person />
              {shop.hasAlerts ? (
                <AlertsCard why="We tell you about new orders, also when Ezyo is closed." />
              ) : null}
              <InstallCard
                isPermanent
                hasAlertsCard={shop.hasAlerts}
                why="Open Ezyo with one tap."
              />
              <LogOutButton />
            </div>
          </ListPage>
          <ShopNav shop={shop} current="/shop/profile" />
        </>
      )}
    </ShopGate>
  );
}
