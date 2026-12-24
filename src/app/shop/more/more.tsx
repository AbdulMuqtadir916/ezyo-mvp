"use client";

import {
  BadgeIndianRupee,
  ChartNoAxesColumn,
  History,
  Truck,
  Users,
} from "lucide-react";
import { LinkList, type ScreenLink } from "@/components/link-list";
import { ListPage } from "@/components/list-page";
import { ShopGate } from "../shop-gate";
import { ShopNav } from "../shop-nav";

const screens: ScreenLink[] = [
  {
    href: "/shop/dashboard",
    title: "Dashboard",
    subtitle: "How your shop is doing today and this week",
    icon: ChartNoAxesColumn,
  },
  {
    href: "/shop/staff",
    title: "Staff",
    subtitle: "Who works in your shop, and what they may do",
    icon: Users,
  },
  {
    href: "/shop/settings",
    title: "Delivery settings",
    subtitle: "Opening hours, distance, fees and how customers pay",
    icon: Truck,
  },
  {
    href: "/shop/activity",
    title: "Activity log",
    subtitle: "Who changed what in your shop, and when",
    icon: History,
  },
  {
    href: "/shop/subscription",
    title: "Subscription",
    subtitle: "What you pay Ezyo, and until when it is paid",
    icon: BadgeIndianRupee,
  },
];

/** The way to the screens that only the owner has. */
export function More() {
  return (
    <ShopGate title="More" backHref="/shop" needs="owner">
      {(shop) => (
        <>
          <ListPage title="More">
            <LinkList links={screens} />
          </ListPage>
          <ShopNav shop={shop} current="/shop/more" />
        </>
      )}
    </ShopGate>
  );
}
