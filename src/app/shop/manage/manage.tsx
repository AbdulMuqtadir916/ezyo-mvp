"use client";

import {
  BadgeIndianRupee,
  ChartNoAxesColumn,
  History,
  Truck,
  Users,
} from "lucide-react";
import { LinkCard, type ScreenLink } from "@/components/link-list";
import { WidePage } from "@/components/list-page";
import { Section } from "@/components/section";
import { Skeleton } from "@/components/ui/skeleton";
import { loadActivity } from "@/lib/activity";
import { dayInIndia } from "@/lib/dates";
import { formatPaise } from "@/lib/money";
import { loadOpeningHours } from "@/lib/shop/delivery-settings";
import { loadNumbers } from "@/lib/shop/numbers";
import { hoursToday } from "@/lib/shop/opening-hours";
import { formatDay } from "@/lib/shop/orders";
import { loadStaff } from "@/lib/shop/staff";
import { loadSubscription, standingOf } from "@/lib/shop/subscription";
import { useLoad } from "@/lib/use-load";
import { ShopGate } from "../shop-gate";
import { ShopNav } from "../shop-nav";

type Screen = Omit<ScreenLink, "subtitle"> & {
  /** What is in it. Shown when its state can't be loaded. */
  about: string;
  /** How it stands right now. */
  load: (shopId: string) => Promise<string>;
};

const GROUPS: { title: string; screens: Screen[] }[] = [
  {
    title: "How it’s going",
    screens: [
      {
        href: "/shop/dashboard",
        title: "Dashboard",
        icon: ChartNoAxesColumn,
        about: "How your shop is doing today and this week",
        load: async (shopId) => {
          const { orders, delivered_value } = (await loadNumbers(shopId)).today;
          if (orders === 0) return "No orders yet today";
          const value =
            delivered_value > 0
              ? `, ${formatPaise(delivered_value)} completed`
              : "";
          return `Today: ${orders} ${orders === 1 ? "order" : "orders"}${value}`;
        },
      },
      {
        href: "/shop/activity",
        title: "Activity log",
        icon: History,
        about: "Who changed what in your shop, and when",
        load: async (shopId) => {
          const [last] = (await loadActivity({ shopId })).entries;
          if (!last) return "Nothing yet";
          const day = formatDay(last.at, Date.now());
          return `Last change ${day[0].toLowerCase()}${day.slice(1)}`;
        },
      },
    ],
  },
  {
    title: "Your shop",
    screens: [
      {
        href: "/shop/settings",
        title: "Delivery settings",
        icon: Truck,
        about: "Opening hours, distance, fees and how customers pay",
        load: async (shopId) =>
          hoursToday(await loadOpeningHours(shopId), Date.now()),
      },
      {
        href: "/shop/staff",
        title: "Staff",
        icon: Users,
        about: "Who works in your shop, and what they may do",
        load: async (shopId) => {
          const { length } = await loadStaff(shopId);
          if (length === 0) return "Only you so far";
          return `${length} ${length === 1 ? "person" : "people"}`;
        },
      },
      {
        href: "/shop/subscription",
        title: "Subscription",
        icon: BadgeIndianRupee,
        about: "What you pay Ezyo, and until when it is paid",
        load: async (shopId) =>
          standingOf(await loadSubscription(shopId), dayInIndia(Date.now()))
            .title,
      },
    ],
  },
];

/** The screens that only the owner has, with how each of them stands. */
export function Manage() {
  return (
    <ShopGate
      frame={WidePage}
      title="Manage your shop"
      backHref="/shop"
      backToLast
      needs="owner"
    >
      {(shop) => (
        <>
          <WidePage title="Manage your shop" backHref="/shop" backToLast>
            <div className="grid items-start gap-5 p-4 md:grid-cols-2 md:gap-x-6">
              {GROUPS.map(({ title, screens }) => (
                <Section key={title} title={title}>
                  {screens.map((screen) => (
                    <ScreenCard
                      key={screen.href}
                      shopId={shop.id}
                      screen={screen}
                    />
                  ))}
                </Section>
              ))}
            </div>
          </WidePage>
          <ShopNav shop={shop} current="/shop/manage" />
        </>
      )}
    </ShopGate>
  );
}

function ScreenCard({ shopId, screen }: { shopId: string; screen: Screen }) {
  const { about, load, ...link } = screen;
  const state = useLoad(shopId, () => load(shopId));
  return (
    <LinkCard
      {...link}
      subtitle={
        state.status === "loading" ? (
          <Skeleton className="block h-5 w-40 rounded-sm" />
        ) : (
          (state.data ?? about)
        )
      }
    />
  );
}
