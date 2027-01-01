"use client";

import { SELLER_LINKS } from "@/lib/shop/ezyo-list";
import { useVisit } from "@/lib/use-visit";
import { ShopGate } from "../../shop-gate";
import { ChooseItems } from "./choose-items";

export function SellerChooseItems() {
  const visit = useVisit();
  return (
    <ShopGate
      title="Choose items"
      backHref={SELLER_LINKS.back}
      needs={["catalogue.edit"]}
    >
      {(shop) => (
        <ChooseItems key={visit} shopId={shop.id} links={SELLER_LINKS} />
      )}
    </ShopGate>
  );
}
