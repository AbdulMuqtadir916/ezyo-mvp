import type { Metadata } from "next";
import { WidePage } from "@/components/list-page";
import { CustomerAccount } from "./account";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage() {
  return (
    <WidePage title="Profile" backHref="/" backToLast>
      <CustomerAccount />
    </WidePage>
  );
}
