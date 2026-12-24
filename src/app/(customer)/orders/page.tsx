import type { Metadata } from "next";
import { ListPage } from "@/components/list-page";
import { Orders } from "./orders";

export const metadata: Metadata = { title: "Orders" };

export default function OrdersPage() {
  return (
    <ListPage title="Orders">
      <Orders />
    </ListPage>
  );
}
