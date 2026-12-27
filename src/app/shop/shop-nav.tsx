"use client";

import {
  ClipboardList,
  Package,
  Settings,
  ShoppingBag,
  User,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { PhoneNav, type Tab } from "@/components/bottom-nav";
import { useNewOrders } from "@/components/new-orders";
import { HeaderBar } from "@/components/site-header";
import type { MyShop } from "@/lib/shop/my-shop";
import { useMyShop } from "./shop-gate";

type MainScreen = "/shop" | "/shop/products" | "/shop/manage" | "/shop/profile";

/** The main screens this person may open, and the way back to shopping. */
export function shopTabs(shop: Pick<MyShop, "isOwner" | "can">, waiting = 0) {
  const tabs: Tab[] = [
    { href: "/shop", label: "Shop orders", icon: ClipboardList, waiting },
  ];
  if (shop.can("catalogue.edit") || shop.can("stock.edit")) {
    tabs.push({ href: "/shop/products", label: "Products", icon: Package });
  }
  if (shop.isOwner) {
    tabs.push({ href: "/shop/manage", label: "Manage", icon: Settings });
  }
  tabs.push(
    { href: "/", label: "Shopping", icon: ShoppingBag },
    { href: "/shop/profile", label: "Profile", icon: User },
  );
  return tabs;
}

/** The screens that are not a tab of their own are all reached from Manage. */
function openTab(pathname: string): MainScreen {
  if (pathname === "/shop" || pathname === "/shop/profile") return pathname;
  return pathname.startsWith("/shop/products")
    ? "/shop/products"
    : "/shop/manage";
}

/** The top of the seller screens on a tablet or computer. */
export function ShopHeader() {
  const pathname = usePathname();
  const shop = useMyShop().data;
  const { waiting } = useNewOrders();

  return (
    <HeaderBar
      homeHref="/shop"
      tabs={shop ? shopTabs(shop, waiting.length) : []}
      current={openTab(pathname)}
    />
  );
}

type ShopNavProps = { shop: MyShop; current: MainScreen };

/** For phones, last on the main seller screens. Wider screens have the ShopHeader. */
export function ShopNav({ shop, current }: ShopNavProps) {
  const { waiting } = useNewOrders();
  return <PhoneNav tabs={shopTabs(shop, waiting.length)} current={current} />;
}
