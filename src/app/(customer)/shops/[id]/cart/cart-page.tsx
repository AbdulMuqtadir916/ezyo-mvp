"use client";

import { MapPin, ShoppingCart, Store } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { LoadFailed, LoadingCards } from "@/components/signed-in";
import { TopBar } from "@/components/top-bar";
import { Button } from "@/components/ui/button";
import { Chip, ChipGroup } from "@/components/ui/chip";
import { Stepper } from "@/components/ui/stepper";
import { WithAddress } from "@/components/with-address";
import type { Address } from "@/lib/customer/addresses";
import { isId } from "@/lib/customer/browse";
import { MOST_OF_ONE, useCart, type CartLine } from "@/lib/customer/cart";
import {
  loadQuote,
  PROBLEMS,
  whyBlocked,
  type PaymentMethod,
  type Quote,
  type QuoteLine,
} from "@/lib/customer/quote";
import { lastStep, stepOf, weightAt } from "@/lib/customer/weight";
import { formatPaise } from "@/lib/money";
import { photoUrl } from "@/lib/shop/photos";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";

export function CartPage() {
  const { id } = useParams<{ id: string }>();
  const known = isId(id);

  return (
    <>
      <TopBar title="Your cart" backHref={known ? `/shops/${id}` : "/"} />
      <main className="flex flex-1 flex-col">
        {known ? (
          <WithAddress>
            {(address) => <Cart key={id} shopId={id} address={address} />}
          </WithAddress>
        ) : (
          <EmptyState
            icon={Store}
            title="This shop does not exist"
            subtitle="Check the link and try again."
            action={
              <Button asChild>
                <Link href="/">See shops near you</Link>
              </Button>
            }
          />
        )}
      </main>
    </>
  );
}

type SetLine = (line: CartLine) => void;

function Cart({ shopId, address }: { shopId: string; address: Address }) {
  const { lines, setLine } = useCart(shopId);
  const isEmpty = lines.length === 0;
  const quote = useLoad(
    isEmpty ? null : `${shopId} ${address.id} ${JSON.stringify(lines)}`,
    () => loadQuote(shopId, address.id, lines),
  );
  // While a changed cart is worked out, the last answer stays on screen.
  const [last, setLast] = useState<Quote>();
  if (quote.data && quote.data !== last) setLast(quote.data);
  const shown = quote.data ?? last;

  if (isEmpty) {
    return (
      <EmptyState
        icon={ShoppingCart}
        title="Your cart is empty"
        subtitle="Add something from the shop first."
        action={
          <Button asChild>
            <Link href={`/shops/${shopId}`}>Back to the shop</Link>
          </Button>
        }
      />
    );
  }
  if (quote.status === "error") {
    return (
      <LoadFailed title="We could not load your cart" retry={quote.reload} />
    );
  }
  if (!shown) return <LoadingCards />;

  const isUpdating = quote.status === "loading";
  const blocked = whyBlocked(shown, address.label);
  return (
    <div className="flex flex-col gap-6 p-4">
      <DeliverTo address={address} />
      <section aria-label={`Items from ${shown.shop_name}`}>
        <h2 className="text-heading-sm">{shown.shop_name}</h2>
        <ul className="flex flex-col">
          {lines.map((line) => (
            <li
              key={`${line.productId} ${line.sizeId}`}
              className="border-b border-line last:border-0"
            >
              <Row
                line={line}
                quoted={quotedFor(line, shown)}
                setLine={setLine}
              />
            </li>
          ))}
        </ul>
      </section>
      <Totals quote={shown} isUpdating={isUpdating} />
      <Payment quote={shown} />
      <p
        role="status"
        className="rounded-md border border-line bg-surface-1 p-3 text-body-md"
      >
        {blocked ?? "You cannot place an order in the app yet."}
      </p>
    </div>
  );
}

function quotedFor(line: CartLine, quote: Quote) {
  return quote.lines.find(
    (one) => one.product_id === line.productId && one.size_id === line.sizeId,
  );
}

function DeliverTo({ address }: { address: Address }) {
  return (
    <section
      aria-label="Deliver to"
      className="flex items-center gap-3 rounded-lg border border-line bg-surface-1 p-4"
    >
      <MapPin aria-hidden className="size-6 shrink-0 text-primary-500" />
      <div className="min-w-0 flex-1">
        <p className="text-heading-sm">Deliver to {address.label}</p>
        <p className="line-clamp-2 text-body-sm text-fg-secondary">
          {address.address}
        </p>
      </div>
      <Link
        href="/address"
        aria-label="Change address"
        className="flex min-h-11 items-center text-label-lg text-primary-500"
      >
        Change
      </Link>
    </section>
  );
}

type RowProps = { line: CartLine; quoted?: QuoteLine; setLine: SetLine };

function Row({ line, quoted, setLine }: RowProps) {
  if (!quoted) return null;
  const name = quoted.name ?? "An item";
  const setAmount = (amount: number) => setLine({ ...line, amount });

  if (quoted.problem) {
    return (
      <div className="flex min-h-15 items-center gap-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-body-md">{name}</p>
          <p className="text-body-sm text-warning">
            {PROBLEMS[quoted.problem]}
          </p>
        </div>
        <Button
          variant="tertiary"
          size="md"
          aria-label={`Remove ${name}`}
          onClick={() => setAmount(0)}
        >
          Remove
        </Button>
      </div>
    );
  }

  const { less, more } = nextAmounts(line.amount, quoted);
  // The price belongs to the amount it was worked out for.
  const isCurrent = quoted.amount === line.amount;
  return (
    <div className="flex min-h-15 items-center gap-2 py-2">
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-body-md">{name}</p>
        <p className="text-body-sm text-fg-secondary">
          {formatPaise(quoted.unit_price ?? 0)} / {quoted.unit}
        </p>
      </div>
      <Stepper
        label={name}
        value={quoted.step ? `${line.amount} ${quoted.unit}` : line.amount}
        onLess={() => setAmount(less)}
        onMore={more === null ? undefined : () => setAmount(more)}
      />
      <p
        className={cn(
          "min-w-16 text-right text-heading-sm",
          !isCurrent && "opacity-50",
        )}
      >
        {formatPaise(quoted.line_total ?? 0)}
      </p>
    </div>
  );
}

/** One step down, where 0 takes it out of the cart, and one up, or null at the most. */
function nextAmounts(amount: number, { min_qty, max_qty, step }: QuoteLine) {
  if (min_qty === null || max_qty === null || step === null) {
    return { less: amount - 1, more: amount < MOST_OF_ONE ? amount + 1 : null };
  }
  const weights = { min_qty, max_qty, step };
  const now = stepOf(weights, amount) ?? 0;
  return {
    less: now > 0 ? weightAt(weights, now - 1) : 0,
    more: now < lastStep(weights) ? weightAt(weights, now + 1) : null,
  };
}

function Totals({ quote, isUpdating }: { quote: Quote; isUpdating: boolean }) {
  const { free_delivery_above, delivery_fee } = quote;
  const isWeighed = quote.lines.some((line) => line.step !== null);

  return (
    <section
      aria-label="Price"
      aria-busy={isUpdating}
      className={cn("flex flex-col gap-2", isUpdating && "opacity-50")}
    >
      <dl className="grid grid-cols-[1fr_auto] gap-y-2 text-body-md">
        <dt>Items</dt>
        <dd className="text-right">{formatPaise(quote.items_total)}</dd>
        <dt>Delivery</dt>
        <dd className="text-right">
          {delivery_fee === 0 ? "Free" : formatPaise(delivery_fee)}
        </dd>
        <dt className="border-t border-line pt-2 text-heading-sm">
          {isWeighed ? "Estimated total" : "Total"}
        </dt>
        <dd className="border-t border-line pt-2 text-right text-heading-sm">
          {formatPaise(quote.grand_total)}
        </dd>
      </dl>
      {delivery_fee > 0 && free_delivery_above !== null ? (
        <p className="text-body-sm text-fg-secondary">
          Delivery is free from {formatPaise(free_delivery_above)}.
        </p>
      ) : null}
      {isWeighed ? (
        <p className="text-body-sm text-fg-secondary">
          Weighed items can end up to 10% more or less, and the total changes
          with them.
        </p>
      ) : null}
    </section>
  );
}

const METHODS = { cash: "Cash", upi: "UPI" };

function Payment({ quote }: { quote: Quote }) {
  const accepted = quote.accepted_payment_methods;
  const [wanted, setWanted] = useState<PaymentMethod>();
  // The shop can stop taking a method while this is open.
  const method = wanted && accepted.includes(wanted) ? wanted : accepted[0];

  return (
    <section aria-label="Payment" className="flex flex-col gap-3">
      <ChipGroup label="Pay the shop when your order arrives">
        {accepted.map((one) => (
          <Chip
            key={one}
            type="radio"
            name="payment"
            checked={one === method}
            onChange={() => setWanted(one)}
          >
            {METHODS[one]}
          </Chip>
        ))}
      </ChipGroup>
      {method === "upi" ? (
        <div className="flex items-center gap-4 rounded-lg border border-line bg-surface-1 p-4">
          {quote.upi_qr_url ? (
            <Image
              src={photoUrl(quote.upi_qr_url)}
              alt={`UPI QR code of ${quote.shop_name}`}
              width={120}
              height={120}
              unoptimized
              className="size-30 shrink-0 rounded-md"
            />
          ) : null}
          {quote.upi_id ? (
            <p className="min-w-0 text-body-md">
              UPI ID of the shop
              <span className="block text-heading-sm break-all select-all">
                {quote.upi_id}
              </span>
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
