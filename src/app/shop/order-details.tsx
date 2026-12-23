"use client";

import { Navigation, Phone, Timer } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { PriceSummary } from "@/components/price-summary";
import { useToast } from "@/components/toast";
import { TopBar } from "@/components/top-bar";
import { Button } from "@/components/ui/button";
import { formatPaise } from "@/lib/money";
import type { MyShop } from "@/lib/shop/my-shop";
import {
  acceptOrder,
  directionsHref,
  FINISHED,
  formatDay,
  isEstimate,
  orderNumber,
  rejectOrder,
  saveWeights,
  STATUS_TEXT,
  timeLeft,
  whyEnded,
  withUnit,
  withWeights,
  type Order,
  type OrderLine,
  type Weights,
} from "@/lib/shop/orders";
import { useChange } from "@/lib/use-change";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";
import { ReasonSheet, WeightSheet } from "./order-sheets";

const REJECT_REASONS = [
  "Out of stock",
  "Shop closed",
  "Too busy",
  "Can't deliver to area",
];

const DOUBLE_TAP_MS = 500;

type OrderDetailsProps = {
  shop: MyShop;
  order: Order;
  /** Says so when the order may have changed meanwhile. */
  warning: ReactNode;
  /** After every try, also one that failed: someone else may have answered the order. */
  onChanged: () => void;
};

export function OrderDetails({
  shop,
  order: saved,
  warning,
  onChanged,
}: OrderDetailsProps) {
  const showToast = useToast();
  const { running, failure, run } = useChange();
  const now = useNow();
  const [isRejecting, setRejecting] = useState(false);
  const [weighingId, setWeighingId] = useState<string>();
  // Of a new order. They are saved when it is accepted.
  const [weights, setWeights] = useState<Weights>({});

  // It takes the place of the list on the same page. Start at the top, with a screen reader too.
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, []);

  // A double tap in the list would else hit the button that shows up in the same place.
  const shownAt = useRef(0);
  useLayoutEffect(() => {
    shownAt.current = Date.now();
  }, [saved.status]);

  const isNew = saved.status === "new";
  const order = isNew ? withWeights(saved, weights) : saved;
  const { customer, delivery_address_snapshot: address } = order;
  const left = timeLeft(order, now);
  const why = whyEnded(order);
  const canAnswer = shop.can("orders.accept");
  const canWeigh =
    canAnswer && ["new", "accepted", "preparing"].includes(order.status);
  const weighing = order.order_item.find(({ id }) => id === weighingId);

  async function save(change: () => PromiseLike<unknown>, done: string) {
    try {
      await change();
      showToast(done);
    } finally {
      onChanged();
    }
  }

  function act(name: string, change: () => PromiseLike<unknown>, done: string) {
    if (Date.now() - shownAt.current < DOUBLE_TAP_MS) return;
    void run(name, () => save(change, done));
  }

  return (
    <>
      <TopBar title={`Order ${orderNumber(order.id)}`} backHref="/shop" />
      <main className="flex flex-1 flex-col gap-6 p-4">
        {warning}
        <section aria-label="Status" className="flex flex-col gap-1">
          <h2
            ref={heading}
            tabIndex={-1}
            className="text-heading-xl outline-none"
          >
            {STATUS_TEXT[order.status]}
          </h2>
          {left ? (
            <p className="flex items-center gap-1 text-heading-sm text-warning">
              <Timer aria-hidden className="size-5" />
              {left}
            </p>
          ) : null}
          {why ? <p className="text-body-md">{why}</p> : null}
          <p className="text-body-sm text-fg-secondary">
            Ordered {formatDay(order.created_at)}
          </p>
        </section>

        <section
          aria-label="Customer"
          className="flex flex-col gap-3 rounded-lg border border-line bg-surface-1 p-4"
        >
          <div className="wrap-anywhere">
            <p className="text-heading-sm">{customer.name || customer.phone}</p>
            {customer.name ? (
              <p className="text-body-md">{customer.phone}</p>
            ) : null}
            <p className="text-body-md text-fg-secondary">
              {[address.address, address.landmark].filter(Boolean).join(", ")}
            </p>
          </div>
          <div className="flex gap-3">
            <Button
              asChild
              variant="secondary"
              size="md"
              className="flex-1 px-3"
            >
              <a href={`tel:${customer.phone}`}>
                <Phone aria-hidden />
                Call
              </a>
            </Button>
            <Button
              asChild
              variant="secondary"
              size="md"
              className="flex-1 px-3"
            >
              <a
                href={directionsHref(address)}
                target="_blank"
                rel="noreferrer"
              >
                <Navigation aria-hidden />
                Directions
              </a>
            </Button>
          </div>
        </section>

        <ul aria-label="Items" className="flex flex-col">
          {order.order_item.map((line) => (
            <Line
              key={line.id}
              line={line}
              onWeigh={canWeigh ? () => setWeighingId(line.id) : undefined}
            />
          ))}
        </ul>
        <PriceSummary
          items={order.items_total}
          delivery={order.delivery_fee}
          total={order.grand_total}
          isEstimate={isEstimate(order)}
        />
        {FINISHED.includes(order.status) ? null : (
          <p className="text-body-md">
            The customer pays{" "}
            {order.payment_method === "upi" ? "with UPI" : "in cash"} at the
            door.
          </p>
        )}
      </main>

      {isNew && canAnswer ? (
        <div className="sticky bottom-0 z-10 flex flex-col gap-3 border-t border-line bg-app p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {failure ? (
            <p role="alert" className="text-body-md text-error">
              {failure}
            </p>
          ) : null}
          <div className="flex gap-3">
            <Button
              variant="destructive"
              size="xl"
              className="flex-1"
              onClick={() => setRejecting(true)}
            >
              Reject
            </Button>
            <Button
              size="xl"
              className="flex-1"
              loading={running === "accept"}
              onClick={() =>
                act(
                  "accept",
                  () => acceptOrder(order.id, weights),
                  "Order accepted",
                )
              }
            >
              Accept
            </Button>
          </div>
        </div>
      ) : null}

      {isRejecting ? (
        <ReasonSheet
          title={`Reject order ${orderNumber(order.id)}?`}
          reasons={REJECT_REASONS}
          button="Reject order"
          onSave={(reason) =>
            save(() => rejectOrder(order.id, reason), "Order rejected")
          }
          onClose={() => setRejecting(false)}
        />
      ) : null}
      {weighing ? (
        <WeightSheet
          line={weighing}
          onSave={async (weight) => {
            const weighed = { [weighing.id]: weight };
            if (isNew) setWeights({ ...weights, ...weighed });
            else {
              await save(() => saveWeights(order.id, weighed), "Weight saved");
            }
          }}
          onClose={() => setWeighingId(undefined)}
        />
      ) : null}
    </>
  );
}

function Line({ line, onWeigh }: { line: OrderLine; onWeigh?: () => void }) {
  const { ordered_weight: ordered, actual_weight: actual } = line;
  const isGone = line.removed_by_seller;
  const unit = line.catalog_node?.product_details?.unit;

  return (
    <li className="flex flex-col border-b border-line py-2 last:border-0">
      <div className="flex min-h-11 items-center gap-3">
        <span
          className={cn(
            "min-w-0 flex-1 text-body-md",
            isGone && "text-fg-secondary line-through",
          )}
        >
          {line.name_snapshot}
          {ordered === null && unit ? (
            <span className="block text-body-sm text-fg-secondary">{unit}</span>
          ) : null}
        </span>
        <span className="text-label-md text-fg-secondary">
          {ordered === null
            ? `× ${line.quantity}`
            : withUnit(line, actual ?? ordered)}
        </span>
        <span className="min-w-16 text-right text-heading-sm">
          {isGone ? "Removed" : formatPaise(line.line_total)}
        </span>
      </div>
      {ordered !== null && !isGone && (onWeigh || actual !== null) ? (
        <div className="flex items-center gap-3">
          {actual !== null ? (
            <span className="flex-1 text-body-sm text-fg-secondary">
              Ordered {withUnit(line, ordered)}
            </span>
          ) : null}
          {onWeigh ? (
            <Button
              variant="tertiary"
              size="md"
              className={cn("px-4", actual === null ? "-ml-4" : "-mr-4")}
              onClick={onWeigh}
            >
              {actual === null ? "Enter weight" : "Change weight"}
            </Button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
