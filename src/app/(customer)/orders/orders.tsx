"use client";

import { ChevronRight, ReceiptText } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { LoadFailed, LoadingCards, SignedIn } from "@/components/signed-in";
import { formatDay, loadOrders, STATUS_TEXT } from "@/lib/customer/orders";
import { formatPaise } from "@/lib/money";
import { useLoad } from "@/lib/use-load";

export function Orders() {
  return (
    <SignedIn why="Log in to see your orders.">
      {(profile) => <List key={profile.id} customerId={profile.id} />}
    </SignedIn>
  );
}

function List({ customerId }: { customerId: string }) {
  const orders = useLoad(customerId, () => loadOrders(customerId));

  if (orders.status === "loading") return <LoadingCards />;
  if (orders.status === "error") {
    return (
      <LoadFailed title="We could not load your orders" retry={orders.reload} />
    );
  }
  if (orders.data.length === 0) {
    return (
      <EmptyState
        icon={ReceiptText}
        title="No orders yet"
        subtitle="Your orders will show up here."
      />
    );
  }
  return (
    <ul className="flex flex-col gap-3 p-4">
      {orders.data.map((order) => (
        <li key={order.id}>
          <Link
            href={`/orders/${order.id}`}
            className="flex items-center gap-3 rounded-lg border border-line bg-surface-1 p-4 outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
          >
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="line-clamp-2 text-heading-sm">
                {order.shop.name}
              </span>
              <span className="text-body-sm text-fg-secondary">
                {formatDay(order.created_at)} · {formatPaise(order.grand_total)}
              </span>
              <span className="text-label-md">{STATUS_TEXT[order.status]}</span>
            </span>
            <ChevronRight aria-hidden className="size-6 shrink-0" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
