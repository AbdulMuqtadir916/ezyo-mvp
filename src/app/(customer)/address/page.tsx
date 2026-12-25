import type { Metadata } from "next";
import { ListPage } from "@/components/list-page";
import { Addresses } from "./addresses";

export const metadata: Metadata = { title: "Deliver to" };

export default function AddressPage() {
  return (
    <ListPage title="Deliver to" backHref="/" backToLast>
      <Addresses />
    </ListPage>
  );
}
