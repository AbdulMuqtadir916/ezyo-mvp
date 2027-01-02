"use client";

import { SELLER_LINKS } from "@/lib/shop/ezyo-list";
import { useVisit } from "@/lib/use-visit";
import { ShopGate } from "../../shop-gate";
import { PriceItems } from "./price-items";

export function SellerPriceItems() {
  const visit = useVisit();
  return (
    <ShopGate
      title="Needs a price"
      backHref={SELLER_LINKS.back}
      needs={["catalogue.edit"]}
    >
      {(shop) => (
        <PriceItems key={visit} shopId={shop.id} links={SELLER_LINKS} />
      )}
    </ShopGate>
  );
}
