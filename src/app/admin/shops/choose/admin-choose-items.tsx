"use client";

import { useSearchParams } from "next/navigation";
import { ChooseItems } from "@/app/shop/products/choose/choose-items";
import { adminLinks } from "@/lib/shop/ezyo-list";
import { useVisit } from "@/lib/use-visit";

/** For the shop in ?shop=<id>. */
export function AdminChooseItems() {
  const shopId = useSearchParams().get("shop") ?? "";
  const visit = useVisit();
  return (
    <ChooseItems
      key={`${shopId} ${visit}`}
      shopId={shopId}
      links={adminLinks(shopId)}
    />
  );
}
