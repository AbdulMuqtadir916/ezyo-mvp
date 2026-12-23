import { LayoutDashboard } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import { TopBar } from "@/components/top-bar";

export const metadata: Metadata = { title: "Admin" };

export default function AdminPage() {
  return (
    <>
      <TopBar title="Admin" />
      <main className="flex flex-1 flex-col">
        <EmptyState
          icon={LayoutDashboard}
          title="Nothing here yet"
          subtitle="Shops and settings will show up here."
        />
      </main>
    </>
  );
}
