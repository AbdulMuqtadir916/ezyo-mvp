import type { Metadata } from "next";
import { ListPage } from "@/components/list-page";
import { ChooseLocation } from "./choose-location";

export const metadata: Metadata = { title: "Delivery location" };

export default function LocationPage() {
  return (
    <ListPage title="Delivery location" backHref="/" backToLast>
      <ChooseLocation />
    </ListPage>
  );
}
