import type { Metadata } from "next";
import { TopBar } from "@/components/top-bar";
import { Account } from "./account";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage() {
  return (
    <>
      <TopBar isNarrow title="Profile" />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col">
        <Account />
      </main>
    </>
  );
}
