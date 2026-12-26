"use client";

import { Account } from "@/app/(customer)/profile/account";
import { useAuth } from "@/components/auth-provider";
import { WidePage } from "@/components/list-page";
import { ShopGate } from "../shop-gate";
import { ShopNav } from "../shop-nav";

/** The same as the Profile of the customer screens, but My shop stays around it. */
export function ShopProfile() {
  const { profile } = useAuth();
  return (
    <ShopGate
      frame={WidePage}
      title="Profile"
      backHref="/shop"
      backToLast
      needs="everyone"
    >
      {(shop) => (
        <>
          <WidePage title="Profile" backHref="/shop" backToLast>
            {profile ? <Account profile={profile} /> : null}
          </WidePage>
          <ShopNav shop={shop} current="/shop/profile" />
        </>
      )}
    </ShopGate>
  );
}
