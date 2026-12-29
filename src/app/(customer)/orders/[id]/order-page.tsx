"use client";

import {
  CircleCheck,
  CircleX,
  MapPin,
  Navigation,
  ReceiptText,
  Store,
  Timer,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { AlertsCard } from "@/components/alerts-card";
import { CARD, IconCircle } from "@/components/card";
import { EmptyState } from "@/components/empty-state";
import { NotUpToDate } from "@/components/not-up-to-date";
import { PriceSummary } from "@/components/price-summary";
import { LoadFailed, LoadingCards, SignedIn } from "@/components/signed-in";
import { Button } from "@/components/ui/button";
import { isId } from "@/lib/customer/browse";
import {
  loadOrder,
  paymentText,
  STATUS_TEXT,
  whyEnded,
  type Order,
} from "@/lib/customer/orders";
import { feeForRider } from "@/lib/customer/rider";
import { useLiveOrders } from "@/lib/customer/use-live-orders";
import { formatPaise } from "@/lib/money";
import {
  amountOf,
  directionsHref,
  FINISHED,
  formatDay,
  formatTime,
  isEstimate,
  orderNumber,
  timeLeft,
  type OrderLine,
} from "@/lib/shop/orders";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";
import { OrderActions } from "./order-actions";
import { OrderSteps } from "./order-steps";
import { PayByUpi } from "./pay-by-upi";
import { RiderCard } from "./rider-card";

export function OrderPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <SignedIn why="Sign in to see your order.">
      {(profile) => <Loader key={id} customerId={profile.id} id={id} />}
    </SignedIn>
  );
}

function Loader({ customerId, id }: { customerId: string; id: string }) {
  const { latest, isStale, status, reload } = useLiveOrders(
    customerId,
    `${customerId} ${id}`,
    async () => (isId(id) ? loadOrder(customerId, id) : null),
  );

  if (!latest) {
    return status === "error" ? (
      <LoadFailed title="We could not load this order" retry={reload} />
    ) : (
      <LoadingCards />
    );
  }
  if (!latest.data) {
    return (
      <EmptyState
        icon={ReceiptText}
        title="This order does not exist"
        subtitle="Check the link, or look at your orders."
        action={
          <Button asChild>
            <Link href="/orders">My orders</Link>
          </Button>
        }
      />
    );
  }
  return (
    <div className="flex flex-col gap-4 p-4">
      {isStale ? <NotUpToDate retry={reload} /> : null}
      <Details order={latest.data} onChanged={reload} />
    </div>
  );
}

type DetailsProps = { order: Order; onChanged: () => void };

function Details({ order, onChanged }: DetailsProps) {
  const { shop, status, delivery_address_snapshot: address } = order;
  const isChanged = status === "awaiting_customer";
  const removed = order.order_item.filter((line) => line.removed_by_seller);
  const kept = order.order_item.filter((line) => !line.removed_by_seller);
  const payment = paymentText(order);
  const actions = <OrderActions order={order} onChanged={onChanged} />;
  // Then the button is what the customer opens this page for.
  const isReady = status === "ready_for_pickup";
  const offer = (
    <AlertsCard why="We tell you when something happens with your order." />
  );

  return (
    <>
      {/* It changes by itself while the customer watches. */}
      <div role="status" className={CARD}>
        {isChanged ? <Changed order={order} /> : <Headline order={order} />}
      </div>
      {/* Right after ordering, on the first screen of a small phone too. */}
      {status === "new" ? offer : null}
      {isReady ? actions : null}
      {isChanged || whyEnded(order) ? null : (
        <div className={CARD}>
          <OrderSteps fulfilment={order.fulfilment} status={status} />
        </div>
      )}
      <RiderCard order={order} />
      {removed.length > 0 ? (
        <Lines title="Not available" lines={removed} isRemoved />
      ) : null}
      <Lines
        title={removed.length > 0 ? "What is left" : shop.name}
        lines={kept}
      />
      <section aria-label="Price" className={cn(CARD, "flex flex-col gap-3")}>
        <h3 className="text-heading-md">Order summary</h3>
        <PriceSummary
          items={order.items_total}
          delivery={order.delivery_fee}
          total={order.grand_total}
          fulfilment={order.fulfilment}
          riderFee={feeForRider(order.rider)}
          isEstimate={isEstimate(order)}
        />
      </section>
      <PayByUpi order={order} />
      {isReady ? null : actions}
      {status === "new" || FINISHED.includes(status) ? null : offer}
      <section
        aria-label={
          address ? "Shop, delivery and payment" : "Pickup and payment"
        }
        className={cn(CARD, "flex flex-col gap-4 text-body-md")}
      >
        <Place
          icon={Store}
          name={address ? shop.name : `Self pickup at ${shop.name}`}
          address={shop.address}
        />
        {address ? (
          <Place
            icon={MapPin}
            name={`Delivery to ${address.label}`}
            address={address.address}
          />
        ) : FINISHED.includes(status) ? null : (
          <Button asChild variant="secondary" size="md">
            <a href={directionsHref(shop)} target="_blank" rel="noreferrer">
              <Navigation aria-hidden />
              Directions <span className="sr-only">(opens in a new tab)</span>
            </a>
          </Button>
        )}
        {payment ? <Place icon={Wallet} name={payment} /> : null}
      </section>
    </>
  );
}

function Headline({ order }: { order: Order }) {
  // Set by the cart, when an earlier try turned out to have arrived.
  const areChangesLost = useSearchParams().get("changes") === "lost";
  const isNew = order.status === "new";
  const why = whyEnded(order);
  const Icon = why ? CircleX : CircleCheck;

  return (
    <div className="flex flex-col items-center gap-2 py-2 text-center">
      <Icon
        aria-hidden
        strokeWidth={1.25}
        className={`mb-2 size-20 ${why ? "text-fg-secondary" : "text-fg-brand"}`}
      />
      <h2 className="text-heading-xl">
        {isNew ? "Order placed" : STATUS_TEXT[order.status]}
      </h2>
      {why ? <p className="text-body-md">{why}</p> : null}
      {isNew ? (
        <p className="text-body-md">
          {order.shop.name} has until {formatTime(order.accept_deadline)} to
          accept it.
        </p>
      ) : null}
      {order.status === "ready_for_pickup" ? (
        <p className="text-body-md">
          Collect it at {order.shop.name} and give them the order number.
        </p>
      ) : null}
      {isNew && areChangesLost ? (
        <p className="rounded-md border border-line bg-surface-1 p-3 text-body-md">
          Your first try did arrive. Changes you made after it are not in this
          order.
        </p>
      ) : null}
      <Ordered order={order} />
    </div>
  );
}

function Changed({ order }: { order: Order }) {
  const left = timeLeft(order, useNow());
  return (
    <div className="flex flex-col gap-2">
      <h2 className="text-heading-xl">{STATUS_TEXT[order.status]}</h2>
      <p className="text-body-md">
        Some items are not available. Do you want the rest for{" "}
        {formatPaise(order.grand_total)}?
      </p>
      {/* Not read out again every minute. */}
      <p
        aria-live="off"
        className="flex items-center gap-1 text-heading-sm text-warning"
      >
        <Timer aria-hidden className="size-5" />
        {left}
      </p>
      <Ordered order={order} />
    </div>
  );
}

function Ordered({ order }: { order: Order }) {
  return (
    <p className="text-body-sm text-fg-secondary">
      Order {orderNumber(order.id)} · {formatDay(order.created_at)}
    </p>
  );
}

type LinesProps = {
  title: string;
  lines: OrderLine[];
  isRemoved?: boolean;
};

function Lines({ title, lines, isRemoved = false }: LinesProps) {
  return (
    <section aria-label={title} className={CARD}>
      <h3 className="mb-1 text-heading-md">{title}</h3>
      <ul className="flex flex-col">
        {lines.map((line) => (
          <li
            key={line.id}
            className={`flex min-h-11 items-center gap-3 border-b border-line py-2 last:border-0 ${isRemoved ? "text-fg-secondary line-through" : ""}`}
          >
            <span className="min-w-0 flex-1 text-body-md">
              {line.name_snapshot}
            </span>
            <span className="text-label-md text-fg-secondary">
              {amountOf(line)}
            </span>
            <span className="min-w-16 text-right text-heading-sm">
              {formatPaise(line.line_total)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

type PlaceProps = { icon: LucideIcon; name: string; address?: string };

function Place({ icon, name, address }: PlaceProps) {
  return (
    <div className="flex items-center gap-3">
      <IconCircle icon={icon} />
      <div className="min-w-0">
        <p className="text-heading-sm wrap-anywhere">{name}</p>
        {address ? <p className="text-fg-secondary">{address}</p> : null}
      </div>
    </div>
  );
}
