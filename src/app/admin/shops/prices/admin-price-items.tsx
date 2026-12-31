"use client";

import { useSearchParams } from "next/navigation";
import { PriceItems } from "@/app/shop/products/prices/price-items";
import { adminLinks } from "@/lib/shop/ezyo-list";
import { useVisit } from "@/lib/use-visit";

/** For the shop in ?shop=<id>. */
export function AdminPriceItems() {
  const shopId = useSearchParams().get("shop") ?? "";
  const visit = useVisit();
  return (
    <PriceItems
      key={`${shopId} ${visit}`}
      shopId={shopId}
      links={adminLinks(shopId)}
    />
  );
}
