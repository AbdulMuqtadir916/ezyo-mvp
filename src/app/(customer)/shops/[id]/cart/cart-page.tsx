"use client";

import { Package, Store } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useAuth } from "@/components/auth-provider";
import { BAR_BUTTON, BarText } from "@/components/bottom-bar";
import { CARD } from "@/components/card";
import { Columns } from "@/components/columns";
import { Button } from "@/components/ui/button";
import { Stepper } from "@/components/ui/stepper";
import { loadPhotos } from "@/lib/customer/browse";
import { MOST_OF_ONE, type CartLine } from "@/lib/customer/cart";
import { checkoutOf, onTheWay } from "@/lib/customer/on-the-way";
import {
  isPriceOf,
  PROBLEMS,
  whyBlocked,
  type QuoteLine,
} from "@/lib/customer/quote";
import { lastStep, stepOf, weightAt } from "@/lib/customer/weight";
import { formatPaise } from "@/lib/money";
import { photoUrl } from "@/lib/shop/photos";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";
import {
  CartScreen,
  DeliverTo,
  itemsText,
  Notice,
  Totals,
  type CartView,
} from "../cart-screen";

export function CartPage() {
  return (
    <CartScreen title="Your cart" backTo={(shopId) => `/shops/${shopId}`}>
      {(view) => <Cart {...view} />}
    </CartScreen>
  );
}

function Cart(view: CartView) {
  const { shopId, place, lines, setLine, quote, isUpdating, fulfilment } = view;
  const { isSignedIn } = useAuth();
  const ids = [...new Set(lines.map((line) => line.productId))].sort();
  // Only for the look: without them there is an icon.
  const photos = useLoad(ids.join(), () => loadPhotos(ids));
  const blocked = whyBlocked(quote, place.label);
  const bar = (
    <>
      {isSignedIn ? (
        <BarText title="Go to checkout" note={itemsText(lines.length)} />
      ) : (
        <BarText title="Sign in to order" note="Your cart stays as it is" />
      )}
      <span className="text-heading-lg text-fg-brand">
        {formatPaise(quote.grand_total)}
      </span>
    </>
  );

  return (
    <Columns
      summary={
        <Totals quote={quote} isUpdating={isUpdating} fulfilment={fulfilment} />
      }
      message={blocked ? <Notice>{blocked}</Notice> : null}
      button={
        blocked || isUpdating ? (
          <Button variant="navy" className={BAR_BUTTON} disabled>
            {bar}
          </Button>
        ) : (
          <Button asChild variant="navy" className={BAR_BUTTON}>
            <Link
              href={
                isSignedIn ? checkoutOf(shopId) : onTheWay("/login", shopId)
              }
            >
              {bar}
            </Link>
          </Button>
        )
      }
    >
      <DeliverTo place={place} />
      <section aria-label={`Items from ${quote.shop_name}`} className={CARD}>
        <h2 className="flex items-center gap-2 border-b border-line pb-3 text-heading-md">
          <Store aria-hidden className="size-5 shrink-0 text-fg-brand" />
          <span className="min-w-0 wrap-anywhere">{quote.shop_name}</span>
        </h2>
        <ul className="-mb-3 flex flex-col">
          {lines.map((line) => (
            <li
              key={`${line.productId} ${line.sizeId}`}
              className="border-b border-line last:border-0"
            >
              <Row
                line={line}
                quoted={quote.lines.find((one) => isPriceOf(one, line))}
                photo={photos.data?.get(line.productId)}
                setLine={setLine}
              />
            </li>
          ))}
        </ul>
      </section>
    </Columns>
  );
}

type RowProps = {
  line: CartLine;
  quoted?: QuoteLine;
  photo?: string;
  setLine: CartView["setLine"];
};

function Row({ line, quoted, photo, setLine }: RowProps) {
  if (!quoted) return null;
  const name = quoted.name ?? "An item";
  const setAmount = (amount: number) => setLine({ ...line, amount });

  if (quoted.problem) {
    return (
      <div className="flex items-center gap-3 py-3">
        <ItemPhoto path={photo} />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-heading-sm">{name}</p>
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
    <div className="flex items-center gap-3 py-3">
      <ItemPhoto path={photo} />
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-heading-sm">{name}</p>
        <p className="text-body-sm text-fg-secondary">
          {formatPaise(quoted.unit_price ?? 0)} / {quoted.unit}
        </p>
        <p
          className={cn(
            "text-heading-sm text-fg-brand",
            !isCurrent && "opacity-50",
          )}
        >
          {formatPaise(quoted.line_total ?? 0)}
        </p>
      </div>
      <Stepper
        tone="grey"
        label={name}
        value={quoted.step ? `${line.amount} ${quoted.unit}` : line.amount}
        isLast={less === 0}
        onLess={() => setAmount(less)}
        onMore={more === null ? undefined : () => setAmount(more)}
      />
    </div>
  );
}

function ItemPhoto({ path }: { path?: string }) {
  return (
    <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md bg-surface-2">
      {path ? (
        <Image
          src={photoUrl(path)}
          alt=""
          width={56}
          height={56}
          unoptimized
          className="size-full object-cover"
        />
      ) : (
        <Package aria-hidden className="size-6" />
      )}
    </span>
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
