import type { Metadata } from "next";
import { ActivityLog } from "@/app/shop/activity/activity-log";

export const metadata: Metadata = { title: "Activity log" };

/** The same screen as the one of the owners, for all shops. */
export default function AdminActivityPage() {
  return <ActivityLog backHref="/admin" backToLast />;
}
