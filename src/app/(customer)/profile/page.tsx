import type { Metadata } from "next";
import { ListPage } from "@/components/list-page";
import { Account } from "./account";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage() {
  return (
    <ListPage title="Profile">
      <Account />
    </ListPage>
  );
}
