"use client";

import { ChevronRight, ReceiptText } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { NotUpToDate } from "@/components/not-up-to-date";
import { LoadFailed, LoadingCards, SignedIn } from "@/components/signed-in";
import {
  loadOrders,
  STATUS_TEXT,
  type OrderSummary,
} from "@/lib/customer/orders";
import { useLiveOrders } from "@/lib/customer/use-live-orders";
import { Button } from "@/components/ui/button";
import { formatPaise } from "@/lib/money";
import { formatDay, timeLeft } from "@/lib/shop/orders";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

export function Orders() {
  return (
    <SignedIn why="Log in to see your orders.">
      {(profile) => <List key={profile.id} customerId={profile.id} />}
    </SignedIn>
  );
}

function List({ customerId }: { customerId: string }) {
  const orders = useLiveOrders(customerId, customerId, () =>
    loadOrders(customerId),
  );
  const now = useNow();

  if (!orders.latest) {
    return orders.status === "error" ? (
      <LoadFailed title="We could not load your orders" retry={orders.reload} />
    ) : (
      <LoadingCards />
    );
  }
  if (orders.latest.data.length === 0) {
    return (
      <EmptyState
        icon={ReceiptText}
        title="No orders yet"
        subtitle="Your orders will show up here."
        action={
          <Button asChild>
            <Link href="/">See shops near you</Link>
          </Button>
        }
      />
    );
  }
  return (
    <div className="flex flex-col gap-3 p-4">
      {orders.isStale ? <NotUpToDate retry={orders.reload} /> : null}
      <ul className="flex flex-col gap-3">
        {orders.latest.data.map((order) => (
          <li key={order.id}>
            <Row order={order} now={now} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Row({ order, now }: { order: OrderSummary; now: number }) {
  const needsAnswer = order.status === "awaiting_customer";
  return (
    <Link
      href={`/orders/${order.id}`}
      className="flex items-center gap-3 rounded-lg border border-line bg-surface-1 p-4 outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
    >
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="line-clamp-2 text-heading-sm">{order.shop.name}</span>
        <span className="text-body-sm text-fg-secondary">
          {formatDay(order.created_at)} · {formatPaise(order.grand_total)}
        </span>
        <span className={cn("text-label-md", needsAnswer && "text-warning")}>
          {[STATUS_TEXT[order.status], needsAnswer && timeLeft(order, now)]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
      <ChevronRight aria-hidden className="size-6 shrink-0" />
    </Link>
  );
}
