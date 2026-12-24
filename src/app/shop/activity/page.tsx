import type { Metadata } from "next";
import { ShopActivity } from "./activity-log";

export const metadata: Metadata = { title: "Activity log" };

export default function ActivityPage() {
  return <ShopActivity />;
}
