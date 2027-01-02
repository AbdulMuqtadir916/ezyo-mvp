"use client";

import {
  ChartNoAxesColumn,
  History,
  Settings,
  Shapes,
  Store,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/components/auth-provider";
import { PhoneNav, type Tab } from "@/components/bottom-nav";
import { HeaderBar } from "@/components/site-header";

const TABS: Tab[] = [
  { href: "/admin", label: "Dashboard", icon: ChartNoAxesColumn },
  { href: "/admin/shops", label: "Shops", icon: Store },
  { href: "/admin/catalogue", label: "Catalogue", icon: Shapes },
  { href: "/admin/activity", label: "Activity", icon: History },
  { href: "/admin/manage", label: "Manage", icon: Settings },
];

/** The screens that are not a tab of their own are all reached from Manage. */
function openTab(pathname: string) {
  if (pathname === "/admin") return "/admin";
  const tab = TABS.slice(1).find(({ href }) => pathname.startsWith(href));
  return tab?.href ?? "/admin/manage";
}

/** The top of the admin screens on a tablet or computer. */
export function AdminHeader() {
  const current = openTab(usePathname());
  const { profile } = useAuth();
  return (
    <HeaderBar
      homeHref="/admin"
      tabs={profile?.is_super_admin ? TABS : []}
      current={current}
    />
  );
}

/** For phones, under every admin screen. */
export function AdminNav() {
  return <PhoneNav tabs={TABS} current={openTab(usePathname())} />;
}
