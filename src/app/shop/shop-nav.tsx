"use client";

import { Ellipsis, Package, ReceiptText } from "lucide-react";
import { usePathname } from "next/navigation";
import { NavBar, type Tab } from "@/components/bottom-nav";
import { HeaderBar } from "@/components/site-header";
import type { MyShop } from "@/lib/shop/my-shop";
import { useMyShop } from "./shop-gate";

type MainScreen = "/shop" | "/shop/products" | "/shop/more";

/** The main screens this person may open. None when there is nothing to switch between. */
function tabsOf(shop: MyShop) {
  const tabs: Tab[] = [{ href: "/shop", label: "Orders", icon: ReceiptText }];
  if (shop.can("catalogue.edit") || shop.can("stock.edit")) {
    tabs.push({ href: "/shop/products", label: "Products", icon: Package });
  }
  if (shop.isOwner) {
    tabs.push({ href: "/shop/more", label: "More", icon: Ellipsis });
  }
  return tabs.length > 1 ? tabs : [];
}

/** The screens that are not a tab of their own are all reached from More. */
function openTab(pathname: string): MainScreen {
  if (pathname === "/shop") return "/shop";
  return pathname.startsWith("/shop/products")
    ? "/shop/products"
    : "/shop/more";
}

/** The top of the seller screens on a tablet or computer. */
export function ShopHeader() {
  const pathname = usePathname();
  const shop = useMyShop().data;

  return (
    <HeaderBar
      homeHref="/shop"
      tabs={shop ? tabsOf(shop) : []}
      current={openTab(pathname)}
    />
  );
}

type ShopNavProps = { shop: MyShop; current: MainScreen };

/**
 * For phones, last on the main seller screens. It keeps the room it covers free. Wider
 * screens have the ShopHeader.
 */
export function ShopNav({ shop, current }: ShopNavProps) {
  const tabs = tabsOf(shop);
  if (tabs.length === 0) return null;

  return (
    <div className="md:hidden">
      <div
        aria-hidden
        className="h-[calc(var(--spacing-bottomnav)+env(safe-area-inset-bottom))] shrink-0"
      />
      <NavBar tabs={tabs} current={current} />
    </div>
  );
}
