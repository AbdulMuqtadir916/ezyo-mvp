import { History } from "lucide-react";
import type { Metadata } from "next";
import { LinkList } from "@/components/link-list";
import { TopBar } from "@/components/top-bar";

export const metadata: Metadata = { title: "Admin" };

export default function AdminPage() {
  return (
    <>
      <TopBar title="Admin" />
      <main className="flex flex-1 flex-col">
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
      </main>
    </>
  );
}
