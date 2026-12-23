import type { Metadata } from "next";
import { ShopSubscription } from "./subscription";

export const metadata: Metadata = { title: "Subscription" };

export default function SubscriptionPage() {
  return <ShopSubscription />;
}
