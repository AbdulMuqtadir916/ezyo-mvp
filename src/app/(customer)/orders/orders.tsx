"use client";

import { ChevronRight, ReceiptText, Store } from "lucide-react";
import Link from "next/link";
import { CARD, CARD_LINK, IconCircle } from "@/components/card";
import { EmptyState } from "@/components/empty-state";
import { NotUpToDate } from "@/components/not-up-to-date";
import { LoadFailed, LoadingCards, SignedIn } from "@/components/signed-in";
import {
  loadOrders,
  STATUS_TEXT,
  type OrderSummary,
} from "@/lib/customer/orders";
import { useLiveOrders } from "@/lib/customer/use-live-orders";
import { Badge } from "@/components/ui/badge";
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
  const { status } = order;
  const needsAnswer = status === "awaiting_customer";
  return (
    <Link
      href={`/orders/${order.id}`}
      className={cn(CARD, CARD_LINK, "flex items-center gap-3")}
    >
      <IconCircle icon={Store} />
      <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <span className="line-clamp-2 text-heading-sm">{order.shop.name}</span>
        <span className="text-body-sm text-fg-secondary">
          {formatDay(order.created_at)}
        </span>
        <Badge variant={badgeOf(status)}>{STATUS_TEXT[status]}</Badge>
        {needsAnswer ? (
          <span className="text-label-md text-warning">
            {timeLeft(order, now)}
          </span>
        ) : null}
      </span>
      <span className="text-heading-sm">{formatPaise(order.grand_total)}</span>
      <ChevronRight aria-hidden className="size-5 shrink-0" />
    </Link>
  );
}

function badgeOf(status: OrderSummary["status"]) {
  if (status === "new" || status === "awaiting_customer") return "waiting";
  if (status === "rejected" || status === "cancelled") return "ended";
  return "going";
}
