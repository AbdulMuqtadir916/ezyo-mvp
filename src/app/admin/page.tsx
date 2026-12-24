import { History, Ruler, Settings, Shapes, Store, User } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { LinkCard, type ScreenLink } from "@/components/link-list";
import { WidePage } from "@/components/list-page";
import { Overview } from "./overview";

export const metadata: Metadata = { title: "Admin" };

const SCREENS: ScreenLink[] = [
  {
    href: "/admin/shops",
    title: "Shops",
    subtitle: "Add a shop, or change its owner, place and amount",
    icon: Store,
  },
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
    icon: Settings,
  },
  {
    href: "/admin/activity",
    title: "Activity log",
    subtitle: "Who changed what in every shop, and when",
    icon: History,
  },
];

export default function AdminPage() {
  return (
    <WidePage
      title="Admin"
      trailing={
        // A wider screen has it in the AdminHeader.
        <Link
          href="/profile"
          aria-label="Profile"
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-surface-2 outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 md:hidden"
        >
          <User aria-hidden className="size-6" />
        </Link>
      }
    >
      <Overview />
      <section className="flex flex-col gap-3 p-4">
        <h2 className="text-heading-md">Manage</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SCREENS.map((screen) => (
            <li key={screen.href}>
              <LinkCard {...screen} />
            </li>
          ))}
        </ul>
      </section>
    </WidePage>
  );
}
