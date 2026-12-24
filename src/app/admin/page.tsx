import { History } from "lucide-react";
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
