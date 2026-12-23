import { User } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import { TopBar } from "@/components/top-bar";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage() {
  return (
    <>
      <TopBar title="Profile" />
      <main className="flex flex-1 flex-col">
        <EmptyState
          icon={User}
          title="Nothing here yet"
          subtitle="Your name and address will show up here."
        />
      </main>
    </>
  );
}
