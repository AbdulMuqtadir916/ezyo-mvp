import { Ellipsis, Package, ReceiptText } from "lucide-react";
import { NavBar, type Tab } from "@/components/bottom-nav";
import type { MyShop } from "@/lib/shop/my-shop";

type ShopNavProps = {
  shop: MyShop;
  current: "/shop" | "/shop/products" | "/shop/more";
};

/** Put it last on the main seller screens. It keeps the room it covers free. */
export function ShopNav({ shop, current }: ShopNavProps) {
  const tabs: Tab[] = [{ href: "/shop", label: "Orders", icon: ReceiptText }];
  if (shop.can("catalogue.edit") || shop.can("stock.edit")) {
    tabs.push({ href: "/shop/products", label: "Products", icon: Package });
  }
  if (shop.isOwner) {
    tabs.push({ href: "/shop/more", label: "More", icon: Ellipsis });
  }
  if (tabs.length === 1) return null;

  return (
    <>
      <div
        aria-hidden
        className="h-[calc(var(--spacing-bottomnav)+env(safe-area-inset-bottom))] shrink-0"
      />
      <NavBar tabs={tabs} current={current} />
    </>
  );
}
