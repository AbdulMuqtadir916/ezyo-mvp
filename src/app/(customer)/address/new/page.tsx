import type { Metadata } from "next";
import { ListPage } from "@/components/list-page";
import { NewAddress } from "./new-address";

export const metadata: Metadata = { title: "Add address" };

export default function NewAddressPage() {
  return (
    <ListPage title="Add address" backHref="/address" backToLast>
      <NewAddress />
    </ListPage>
  );
}
