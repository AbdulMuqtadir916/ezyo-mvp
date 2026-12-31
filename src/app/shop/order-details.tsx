"use client";

import { Navigation, Phone, Store, Timer } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { CARD } from "@/components/card";
import { Columns } from "@/components/columns";
import { WidePage } from "@/components/list-page";
import { PriceSummary } from "@/components/price-summary";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { formatPaise } from "@/lib/money";
import type { MyShop } from "@/lib/shop/my-shop";
import {
  amountOf,
  cancelOrder,
  complete,
  directionsHref,
  FINISHED,
  formatDay,
  isEstimate,
  orderNumber,
  rejectOrder,
  removeItems,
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
import {
  canCancel,
  hasRider,
  isBack,
  riderFee,
  rideOf,
} from "@/lib/shop/rides";
import { useNow } from "@/lib/use-now";
import { useStartAtTop } from "@/lib/use-start-at-top";
import { cn } from "@/lib/utils";
import { NextSteps } from "./next-steps";
import {
  PaymentSheet,
  ReasonSheet,
  RemoveSheet,
  WeightSheet,
} from "./order-sheets";
import { RiderCard } from "./rider-card";

const PAYS = { cash: "in cash", upi: "with UPI" };

type OrderDetailsProps = {
  shop: MyShop;
  order: Order;
  /** Whether riders of a delivery partner are switched on for this shop. */
  canBookRiders: boolean;
  /** Says so when the order may have changed meanwhile. */
  warning: ReactNode;
  /** After every try, also one that failed: someone else may have answered the order. */
  onChanged: () => void;
};

export function OrderDetails({
  shop,
  order: saved,
  canBookRiders,
  warning,
  onChanged,
}: OrderDetailsProps) {
  const heading = useStartAtTop<HTMLHeadingElement>();
  const showToast = useToast();
  const now = useNow();
  const [question, setQuestion] = useState<
    "reject" | "remove" | "payment" | "cancel"
  >();
  const [weighingId, setWeighingId] = useState<string>();
  // Of a new order. They are saved when it is accepted.
  const [weights, setWeights] = useState<Weights>({});

  const { status } = saved;
  // The button that was just used may be gone. A keyboard or a screen reader goes on from here.
  useEffect(() => {
    if (document.activeElement === document.body) {
      heading.current?.focus({ preventScroll: true });
    }
  }, [status, heading]);

  const isNew = status === "new";
  const isPacking = status === "accepted" || status === "preparing";
  const isPickup = saved.fulfilment === "pickup";
  const isReady = status === "ready_for_pickup";
  const isPickedUp = status === "picked_up";
  const order = isNew ? withWeights(saved, weights) : saved;
  const { customer, delivery_address_snapshot: address } = order;
  const left = timeLeft(order, now);
  const why = whyEnded(order);
  const canAccept = shop.can("orders.accept");
  const canWeigh = canAccept && (isNew || isPacking);
  const paidWith = order.payment_method_recorded;
  const weighing = order.order_item.find(({ id }) => id === weighingId);
  const ride = rideOf(order);

  async function save(change: () => PromiseLike<unknown>, done: string) {
    try {
      await change();
      showToast(done);
    } finally {
      onChanged();
    }
  }

  return (
    <>
      <WidePage
        isCentered
        title={`Order ${orderNumber(order.id)}`}
        backHref="/shop"
        backToLast
      >
        <Columns
          summary={
            <>
              <section
                aria-label="Price"
                className={cn(CARD, "flex flex-col gap-3")}
              >
                <h3 className="text-heading-md">Order summary</h3>
                <PriceSummary
                  items={order.items_total}
                  delivery={order.delivery_fee}
                  total={order.grand_total}
                  fulfilment={order.fulfilment}
                  riderFee={riderFee(order.rider_booking.at(0))}
                  isEstimate={isEstimate(order)}
                />
                {paidWith ? (
                  <p className="text-body-md">Paid {PAYS[paidWith]}.</p>
                ) : FINISHED.includes(status) ? null : (
                  <p className="text-body-md">
                    The customer pays {PAYS[order.payment_method]}
                    {isPickup
                      ? " when collecting it"
                      : ride
                        ? ""
                        : " at the door"}
                    .
                  </p>
                )}
                {/* When the customer marked it, nobody asked how they paid. */}
                {isPickedUp && shop.can("orders.update") ? (
                  <Button
                    variant="tertiary"
                    size="md"
                    className="-mb-2 -ml-4 self-start px-4"
                    onClick={() => setQuestion("payment")}
                  >
                    Correct the payment
                  </Button>
                ) : null}
              </section>
              {(isPacking || isReady || isBack(order)) &&
              shop.can("orders.update") ? (
                <Button
                  variant="destructive"
                  onClick={() => setQuestion("cancel")}
                >
                  Cancel order
                </Button>
              ) : null}
            </>
          }
          button={
            <NextSteps
              shop={shop}
              order={order}
              weights={weights}
              onSave={save}
              onAsk={setQuestion}
            />
          }
        >
          {warning}
          <section
            aria-label="Status"
            className={cn(CARD, "flex flex-col gap-1")}
          >
            <h2
              ref={heading}
              tabIndex={-1}
              className="text-heading-xl outline-none"
            >
              {STATUS_TEXT[status]}
            </h2>
            {isPickup ? (
              <p className="flex items-center gap-1 text-heading-sm">
                <Store aria-hidden className="size-5 text-fg-brand" />
                Self pickup
              </p>
            ) : null}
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

          <RiderCard
            order={order}
            canBookRiders={canBookRiders}
            canUpdate={shop.can("orders.update")}
            onSave={save}
          />

          <section
            aria-label="Customer"
            className={cn(CARD, "flex flex-col gap-3")}
          >
            <div className="wrap-anywhere">
              <h3 className="text-heading-md">
                {customer.name || customer.phone}
              </h3>
              {customer.name ? (
                <p className="text-body-md">{customer.phone}</p>
              ) : null}
              <p className="text-body-md text-fg-secondary">
                {address
                  ? [address.address, address.landmark]
                      .filter(Boolean)
                      .join(", ")
                  : "Collects the order from your shop."}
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
              {address ? (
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
                    Directions{" "}
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                </Button>
              ) : null}
            </div>
          </section>

          <section aria-label="Items" className={CARD}>
            <h3 className="mb-1 text-heading-md">Items</h3>
            <ul className="flex flex-col">
              {order.order_item.map((line) => (
                <Line
                  key={line.id}
                  line={line}
                  onWeigh={canWeigh ? () => setWeighingId(line.id) : undefined}
                />
              ))}
            </ul>
            {isNew && canAccept && order.order_item.length > 1 ? (
              <Button
                variant="tertiary"
                size="md"
                className="mt-1 -ml-4 px-4"
                onClick={() => setQuestion("remove")}
              >
                Remove items
              </Button>
            ) : null}
          </section>
        </Columns>
      </WidePage>

      {question === "reject" ? (
        <ReasonSheet
          title={`Reject order ${orderNumber(order.id)}?`}
          button="Reject order"
          order={order}
          onSave={(reason) =>
            save(() => rejectOrder(order.id, reason), "Order rejected")
          }
          onClose={() => setQuestion(undefined)}
        />
      ) : null}
      {question === "remove" ? (
        <RemoveSheet
          order={order}
          canEditStock={shop.can("stock.edit")}
          onSave={(ids, alsoOutOfStock) =>
            save(
              () => removeItems(order.id, ids, alsoOutOfStock, weights),
              "Items removed",
            )
          }
          onClose={() => setQuestion(undefined)}
        />
      ) : null}
      {question === "payment" ? (
        <PaymentSheet
          chosen={paidWith ?? order.payment_method}
          title={
            isPickedUp
              ? "Correct the payment"
              : isPickup
                ? "Order picked up"
                : "Order delivered"
          }
          button={
            isPickedUp
              ? "Save"
              : isPickup
                ? "Mark as picked up"
                : "Mark as delivered"
          }
          onSave={(method) =>
            save(
              () => complete(order, method),
              isPickedUp
                ? "Payment saved"
                : isPickup
                  ? "Marked as picked up"
                  : "Marked as delivered",
            )
          }
          onClose={() => setQuestion(undefined)}
        />
      ) : null}
      {question === "cancel" ? (
        <ReasonSheet
          title={`Cancel order ${orderNumber(order.id)}?`}
          button="Cancel order"
          order={order}
          note={
            ride && canCancel(ride)
              ? `The rider is cancelled too.${hasRider(ride) ? " That can cost extra." : ""}`
              : ride && isBack(order)
                ? `The customer has paid you ${formatPaise(ride.paid)} by UPI. Agree with them on what you give back.`
                : undefined
          }
          onSave={(reason) =>
            save(() => cancelOrder(order.id, reason), "Order cancelled")
          }
          onClose={() => setQuestion(undefined)}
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
          {amountOf(line)}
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
