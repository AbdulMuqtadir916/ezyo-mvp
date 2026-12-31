"use client";

import {
  BadgeIndianRupee,
  ChevronRight,
  ClipboardList,
  Motorbike,
  Store,
  Timer,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { AlertsCard } from "@/components/alerts-card";
import { EmptyState } from "@/components/empty-state";
import { InstallCard } from "@/components/install-card";
import { CARD, CARD_LINK } from "@/components/card";
import { LinkCard } from "@/components/link-list";
import { WidePage } from "@/components/list-page";
import { useNewOrders } from "@/components/new-orders";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { dayInIndia } from "@/lib/dates";
import { formatPaise } from "@/lib/money";
import type { MyShop } from "@/lib/shop/my-shop";
import { useOrderChanges } from "@/lib/shop/order-changes";
import {
  badgeOf,
  FINISHED,
  formatDay,
  loadOrders,
  orderNumber,
  PAYMENT_TEXT,
  STATUS_TEXT,
  timeLeft,
  whyEnded,
  type Order,
} from "@/lib/shop/orders";
import { describeRide, rideOf } from "@/lib/shop/rides";
import {
  loadSubscription,
  standingOf,
  type Subscription,
} from "@/lib/shop/subscription";
import { useLoad } from "@/lib/use-load";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";
import { MainPage } from "./main-page";
import { OrderDetails } from "./order-details";
import { LoadFailed, LoadingRows } from "./shop-gate";
import { ShopNav } from "./shop-nav";

/** The orders of the shop, kept up to date. ?order=<id> opens one of them. */
export function Orders({ shop }: { shop: MyShop }) {
  const openedId = useSearchParams().get("order");
  const orders = useLoad(shop.id, () => loadOrders(shop.id, openedId));
  const subscription = useLoad(shop.isOwner ? shop.id : null, () =>
    loadSubscription(shop.id),
  );
  useOrderChanges(`orders:${shop.id}`, () => {
    orders.reload();
    subscription.reload();
  });
  const { hasSound } = useNewOrders();

  // Loading again can fail, for example without internet. Then keep the last list.
  const [latest, setLatest] = useState(orders.data);
  if (orders.data && orders.data !== latest) setLatest(orders.data);

  const opened =
    latest &&
    [...latest.open, ...latest.finished, ...latest.opened].find(
      ({ id }) => id === openedId,
    );
  // An older order is only there when these were loaded for it. The back and forward buttons
  // can lead to one while the list is on screen.
  const isMissing =
    latest !== undefined &&
    openedId !== null &&
    !opened &&
    latest.openedId !== openedId;
  const { reload } = orders;
  useEffect(() => {
    if (isMissing) reload();
  }, [isMissing, openedId, reload]);

  const warning =
    orders.status !== "ready" ? (
      <div className={cn(CARD, "flex items-center gap-3")}>
        <p role="alert" className="flex-1 text-body-md">
          We can&apos;t check for new orders. Check your internet connection.
        </p>
        <Button variant="secondary" size="md" onClick={orders.reload}>
          Try again
        </Button>
      </div>
    ) : null;

  let content: ReactNode;
  if (!latest || isMissing) {
    content =
      orders.status === "error" ? (
        <LoadFailed
          title="We could not load your orders"
          retry={orders.reload}
        />
      ) : (
        <LoadingRows />
      );
  } else if (openedId) {
    if (opened) {
      return (
        <OrderDetails
          key={opened.id}
          shop={shop}
          order={opened}
          canBookRiders={latest.canBookRiders}
          warning={warning}
          onChanged={orders.reload}
        />
      );
    }
    content = (
      <EmptyState
        icon={ClipboardList}
        title="This order is not here"
        subtitle="The link may be wrong, or the order is from another shop."
        action={
          <Button asChild>
            <Link href="/shop">All orders</Link>
          </Button>
        }
      />
    );
  } else {
    content = (
      <List open={latest.open} finished={latest.finished}>
        {warning}
        {subscription.data === undefined ? null : (
          <SubscriptionNotice subscription={subscription.data} />
        )}
        {shop.hasAlerts && !hasSound ? (
          <p className="text-body-sm text-fg-secondary">
            Tap the screen once to hear a sound when an order comes in.
          </p>
        ) : null}
        {shop.hasAlerts ? (
          <AlertsCard why="We tell you about new orders, also when Ezyo is closed." />
        ) : null}
        <InstallCard
          hasAlertsCard={shop.hasAlerts}
          why="Open your orders with one tap."
        />
      </List>
    );
  }

  return openedId ? (
    <WidePage isCentered title="Order" backHref="/shop" backToLast>
      {content}
    </WidePage>
  ) : (
    <>
      <MainPage title="My shop" subtitle={shop.name}>
        {content}
      </MainPage>
      <ShopNav shop={shop} current="/shop" />
    </>
  );
}

type SubscriptionNoticeProps = { subscription: Subscription | null };

/** From a few days before the subscription ends, until it is paid. */
function SubscriptionNotice({ subscription }: SubscriptionNoticeProps) {
  const { title, text, isDue, isHidden } = standingOf(
    subscription,
    dayInIndia(useNow()),
  );
  return isDue || isHidden ? (
    <LinkCard
      href="/shop/subscription"
      title={title}
      subtitle={text}
      icon={BadgeIndianRupee}
    />
  ) : null;
}

type ListProps = {
  open: Order[];
  finished: Order[];
  /** Messages above the list. */
  children: ReactNode;
};

function List({ open, finished, children }: ListProps) {
  const now = useNow();
  const sections = [
    { title: "New", orders: open.filter(({ status }) => status === "new") },
    {
      title: "In progress",
      orders: open.filter(({ status }) => status !== "new"),
    },
    { title: "Finished", orders: finished },
  ].filter(({ orders }) => orders.length > 0);

  return (
    <div className="flex flex-1 flex-col gap-6 p-4">
      {children}
      {sections.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No orders yet"
          subtitle="New orders for your shop will show up here."
        />
      ) : (
        sections.map(({ title, orders }) => (
          <section key={title} className="flex flex-col gap-3">
            <h2 className="text-heading-lg">
              {title} ({orders.length})
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {orders.map((order) => (
                <li key={order.id}>
                  <Row order={order} now={now} />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}

/** Green all over while it waits for an answer, so nobody overlooks it. */
const WAITS =
  "border border-primary-500 bg-primary-50 motion-safe:animate-call";

function Row({ order, now }: { order: Order; now: number }) {
  const { status } = order;
  const isNew = status === "new";
  const count = order.order_item.filter(
    (line) => !line.removed_by_seller,
  ).length;
  const left = timeLeft(order, now);
  const why = whyEnded(order);
  const ride = FINISHED.includes(status) ? null : rideOf(order);

  return (
    <Link
      href={`/shop?order=${order.id}`}
      className={cn(
        CARD,
        CARD_LINK,
        "flex h-full items-center gap-3",
        isNew && WAITS,
      )}
    >
      <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <span className="line-clamp-2 text-heading-sm">
          {order.customer.name || order.customer.phone}
        </span>
        <span className="text-body-sm text-fg-secondary">
          {orderNumber(order.id)} · {formatDay(order.created_at, now)}
        </span>
        <span className="text-body-sm text-fg-secondary">
          {count} {count === 1 ? "item" : "items"} ·{" "}
          {PAYMENT_TEXT[order.payment_method_recorded ?? order.payment_method]}
        </span>
        {order.fulfilment === "pickup" ? (
          <span className="flex items-center gap-1 text-label-md">
            <Store aria-hidden className="size-4 text-fg-brand" />
            Self pickup
          </span>
        ) : null}
        <span className="mt-1 flex flex-wrap items-center gap-2 text-label-md">
          <Badge variant={isNew ? "newOrder" : badgeOf(status)}>
            {STATUS_TEXT[status]}
          </Badge>
          {left ? (
            <span className="flex items-center gap-1 text-warning">
              <Timer aria-hidden className="size-4" />
              {left}
            </span>
          ) : null}
          {why}
        </span>
        {ride ? (
          <span className="flex items-center gap-1.5 text-label-md">
            <Motorbike aria-hidden className="size-4 shrink-0" />
            {describeRide(ride, now).title}
          </span>
        ) : null}
      </span>
      <span className="text-heading-sm">{formatPaise(order.grand_total)}</span>
      <ChevronRight aria-hidden className="size-5 shrink-0" />
    </Link>
  );
}
