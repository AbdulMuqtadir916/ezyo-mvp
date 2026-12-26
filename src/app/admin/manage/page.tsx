import {
  Ruler,
  Shapes,
  ShoppingBag,
  SlidersHorizontal,
  User,
} from "lucide-react";
import type { Metadata } from "next";
import { LinkList, type ScreenLink } from "@/components/link-list";
import { ListPage } from "@/components/list-page";

export const metadata: Metadata = { title: "Manage" };

const SCREENS: ScreenLink[] = [
  {
    href: "/admin/categories",
    title: "Shop categories",
    subtitle: "What kinds of shops there are",
    icon: Shapes,
  },
  {
    href: "/admin/size-lists",
    title: "Size lists",
    subtitle: "The sizes that every shop can choose from",
    icon: Ruler,
  },
  {
    href: "/admin/settings",
    title: "Settings",
    subtitle: "Waiting times, and where shops pay Ezyo",
    icon: SlidersHorizontal,
  },
  {
    href: "/",
    title: "Shopping",
    subtitle: "See Ezyo the way customers do",
    icon: ShoppingBag,
  },
  {
    href: "/profile",
    title: "Profile",
    subtitle: "Your name, notifications and sign out",
    icon: User,
  },
];

export default function AdminManagePage() {
  return (
    <ListPage title="Manage Ezyo" backHref="/admin" backToLast>
      <LinkList links={SCREENS} />
    </ListPage>
  );
}
