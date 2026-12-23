import type { Metadata } from "next";
import { TopBar } from "@/components/top-bar";
import { Account } from "./account";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage() {
  return (
    <>
      <TopBar title="Profile" />
      <main className="flex flex-1 flex-col">
        <Account />
      </main>
    </>
  );
}
