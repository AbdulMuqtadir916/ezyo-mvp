"use client";

import { CircleCheck, ReceiptText } from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { EmptyState } from "@/components/empty-state";
import { PriceSummary } from "@/components/price-summary";
import { LoadFailed, LoadingCards, SignedIn } from "@/components/signed-in";
import { Button } from "@/components/ui/button";
import { UpiDetails } from "@/components/upi-details";
import { isId } from "@/lib/customer/browse";
import {
  formatDay,
  formatTime,
  loadOrder,
  orderNumber,
  STATUS_TEXT,
  type Order,
} from "@/lib/customer/orders";
import { formatPaise } from "@/lib/money";
import { useLoad } from "@/lib/use-load";

export function OrderPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <SignedIn why="Log in to see your order.">
      {(profile) => <Loader key={id} customerId={profile.id} id={id} />}
    </SignedIn>
  );
}

function Loader({ customerId, id }: { customerId: string; id: string }) {
  const order = useLoad(`${customerId} ${id}`, async () =>
    isId(id) ? loadOrder(customerId, id) : null,
  );

  if (order.status === "loading") return <LoadingCards />;
  if (order.status === "error") {
    return (
      <LoadFailed title="We could not load this order" retry={order.reload} />
    );
  }
  if (!order.data) {
    return (
      <EmptyState
        icon={ReceiptText}
        title="This order does not exist"
        subtitle="Check the link, or look at your orders."
        action={
          <Button asChild>
            <Link href="/orders">Your orders</Link>
          </Button>
        }
      />
    );
  }
  return <Details order={order.data} />;
}

function Details({ order }: { order: Order }) {
  const { shop, delivery_address_snapshot: address } = order;
  // Set by the cart, when an earlier try turned out to have arrived.
  const areChangesLost = useSearchParams().get("changes") === "lost";
  const isNew = order.status === "new";
  const isDelivered = order.status === "delivered";
  const isToBePaid =
    !isDelivered && order.status !== "rejected" && order.status !== "cancelled";
  const method = order.payment_method === "upi" ? "UPI" : "cash";
  const Icon = isNew ? CircleCheck : ReceiptText;

  return (
    <div className="flex flex-col gap-6 p-4">
      <div className="flex flex-col items-center gap-2 py-4 text-center">
        <Icon
          aria-hidden
          strokeWidth={1.25}
          className="mb-2 size-20 text-primary-500"
        />
        <h2 className="text-heading-xl">
          {isNew ? "Order placed" : STATUS_TEXT[order.status]}
        </h2>
        {isNew ? (
          <p className="text-body-md">
            {shop.name} has until {formatTime(order.accept_deadline)} to accept
            it.
          </p>
        ) : null}
        {isNew && areChangesLost ? (
          <p className="rounded-md border border-line bg-surface-1 p-3 text-body-md">
            Your first try did arrive. Changes you made after it are not in this
            order.
          </p>
        ) : null}
        <p className="text-body-sm text-fg-secondary">
          Order {orderNumber(order.id)} · {formatDay(order.created_at)}
        </p>
      </div>
      <section aria-label={`Items from ${shop.name}`}>
        <h3 className="text-heading-sm">{shop.name}</h3>
        <ul className="flex flex-col">
          {order.order_item.map((item) => (
            <li
              key={item.id}
              className="flex min-h-11 items-center gap-3 border-b border-line py-2 last:border-0"
            >
              <span className="min-w-0 flex-1 text-body-md">
                {item.name_snapshot}
              </span>
              <span className="text-label-md text-fg-secondary">
                {item.quantity
                  ? `× ${item.quantity}`
                  : `${item.ordered_weight} ${item.catalog_node?.product_details?.unit ?? ""}`}
              </span>
              <span className="min-w-16 text-right text-heading-sm">
                {formatPaise(item.line_total)}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <PriceSummary
        items={order.items_total}
        delivery={order.delivery_fee}
        total={order.grand_total}
        isEstimate={
          isNew && order.order_item.some((item) => item.ordered_weight !== null)
        }
      />
      <section aria-label="Delivery and payment" className="text-body-md">
        <p className="text-heading-sm">{address.label}</p>
        <p className="text-fg-secondary">{address.address}</p>
        {isToBePaid || isDelivered ? (
          <p className="mt-4 text-heading-sm">
            {isDelivered
              ? `Paid with ${method}`
              : `Pay with ${method} when it arrives`}
          </p>
        ) : null}
      </section>
      {isToBePaid && order.payment_method === "upi" ? (
        <UpiDetails
          shopName={shop.name}
          upiId={shop.upi_id}
          qrPath={shop.upi_qr_url}
        />
      ) : null}
    </div>
  );
}
