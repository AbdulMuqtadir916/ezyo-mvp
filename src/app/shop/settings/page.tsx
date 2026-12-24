import type { Metadata } from "next";
import { DeliverySettings } from "./delivery-settings";

export const metadata: Metadata = { title: "Delivery settings" };

export default function DeliverySettingsPage() {
  return <DeliverySettings />;
}
