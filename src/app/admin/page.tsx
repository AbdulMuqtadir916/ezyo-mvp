import { History, Ruler, Settings, Shapes, Store } from "lucide-react";
import type { Metadata } from "next";
import { LinkList } from "@/components/link-list";
import { ListPage } from "@/components/list-page";

export const metadata: Metadata = { title: "Admin" };

export default function AdminPage() {
  return (
    <ListPage title="Admin">
      <LinkList
        links={[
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
        ]}
      />
    </ListPage>
  );
}
