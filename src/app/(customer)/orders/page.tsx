import type { Metadata } from "next";
import { ListPage } from "@/components/list-page";
import { Orders } from "./orders";

export const metadata: Metadata = { title: "My orders" };

export default function OrdersPage() {
  return (
    <ListPage title="My orders" backHref="/" backToLast>
      <Orders />
    </ListPage>
  );
}
