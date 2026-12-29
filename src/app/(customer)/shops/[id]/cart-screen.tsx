"use client";

import { MapPin, ShoppingCart, Store } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  useEffect,
  useEffectEvent,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { useAuth } from "@/components/auth-provider";
import { CARD, IconCircle } from "@/components/card";
import { EmptyState } from "@/components/empty-state";
import { PriceSummary } from "@/components/price-summary";
import { LoadFailed, LoadingCards } from "@/components/signed-in";
import { TopBar } from "@/components/top-bar";
import { Button } from "@/components/ui/button";
import { WithPlace } from "@/components/with-place";
import { isId } from "@/lib/customer/browse";
import { useCart, useFulfilment, type CartLine } from "@/lib/customer/cart";
import { onTheWay } from "@/lib/customer/on-the-way";
import {
  changePlace,
  placeKey,
  type DeliveryPlace,
} from "@/lib/customer/place";
import {
  findLostOrder,
  forgetAttempt,
  isSameCart,
} from "@/lib/customer/place-order";
import { loadQuote, withoutRemoved, type Quote } from "@/lib/customer/quote";
import { formatPaise } from "@/lib/money";
import type { Fulfilment } from "@/lib/shop/orders";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";

export type CartView = {
  shopId: string;
  place: DeliveryPlace;
  /** Chosen at the checkout. The cart always shows a delivery. */
  fulfilment: Fulfilment;
  setFulfilment: (fulfilment: Fulfilment) => void;
  lines: CartLine[];
  setLine: (line: CartLine) => void;
  /** What it costs. While a changed cart is worked out, this is the last answer. */
  quote: Quote;
  /** What that answer is for. Differs from fulfilment until the new answer is there. */
  quotedFor: Fulfilment;
  isUpdating: boolean;
  reload: () => void;
  showOrder: (order: { id: string; changesLost: boolean }) => void;
};

type CartScreenProps = {
  title: string;
  backTo: (shopId: string) => string;
  /** For an order it takes a saved address. To see what a cart costs, a place is enough. */
  needsAddress?: boolean;
  children: (view: CartView) => ReactNode;
};

/** What the cart and the checkout share: both show the cart as the database sees it now. */
export function CartScreen({
  title,
  backTo,
  needsAddress = false,
  children,
}: CartScreenProps) {
  const { id } = useParams<{ id: string }>();
  const known = isId(id);
  const { length } = useCart(id).lines;

  return (
    <>
      <TopBar
        title={title}
        subtitle={known && length > 0 ? itemsText(length) : undefined}
        isCentered
        backHref={known ? backTo(id) : "/"}
        backToLast
      />
      <main className="flex flex-1 flex-col bg-app-alt">
        {known ? (
          <WithPlace>
            {(place) =>
              needsAddress && !place.id && length > 0 ? (
                <ToAddress shopId={id} />
              ) : (
                // The answer for another place says nothing about this one.
                <Quoted
                  isCheckout={needsAddress}
                  key={`${id} ${placeKey(place)}`}
                  shopId={id}
                  place={place}
                >
                  {children}
                </Quoted>
              )
            }
          </WithPlace>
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

/** Leads to what an order still needs. From there it goes on to the checkout. */
function ToAddress({ shopId }: { shopId: string }) {
  const router = useRouter();
  const { isSignedIn } = useAuth();
  const step = isSignedIn ? "/address/new" : "/login";
  useEffect(() => {
    router.replace(onTheWay(step, shopId));
  }, [router, step, shopId]);
  return <LoadingCards />;
}

type QuotedProps = Pick<CartView, "shopId" | "place"> &
  Pick<CartScreenProps, "children"> & { isCheckout: boolean };

function Quoted({ shopId, place, isCheckout, children }: QuotedProps) {
  const router = useRouter();
  const { lines, setLine, clear } = useCart(shopId);
  const [isLeaving, startLeaving] = useTransition();
  const [chosen, setFulfilment] = useFulfilment(shopId);
  const fulfilment = isCheckout ? chosen : "delivery";
  const isEmpty = lines.length === 0;
  const quote = useLoad(
    isEmpty ? null : `${fulfilment} ${JSON.stringify(lines)}`,
    () => loadQuote(shopId, place, lines, fulfilment),
  );
  const [last, setLast] = useState<{ quote: Quote; quotedFor: Fulfilment }>();
  if (quote.data && quote.data !== last?.quote) {
    setLast({ quote: quote.data, quotedFor: fulfilment });
  }
  const shown = quote.data
    ? { quote: quote.data, quotedFor: fulfilment }
    : last;

  function showOrder({
    id,
    changesLost,
  }: {
    id: string;
    changesLost: boolean;
  }) {
    const note = changesLost ? "?changes=lost" : "";
    startLeaving(() => router.replace(`/orders/${id}${note}`));
    clear();
  }

  // The app can be closed before the answer to an order arrives.
  const showLostOrder = useEffectEvent(
    ({ id, sent }: NonNullable<Awaited<ReturnType<typeof findLostOrder>>>) => {
      forgetAttempt(shopId);
      showOrder({ id, changesLost: !isSameCart(sent, place.id, lines) });
    },
  );
  useEffect(() => {
    let isWanted = true;
    findLostOrder(shopId).then(
      (found) => {
        if (found && isWanted) showLostOrder(found);
      },
      () => {
        // Ordering again uses the same key, so it finds the order too.
      },
    );
    return () => {
      isWanted = false;
    };
  }, [shopId]);

  if (isLeaving) return <LoadingCards />;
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
  if (quote.status === "ready" && !quote.data) {
    return (
      <EmptyState
        icon={Store}
        title="This shop is not on Ezyo right now"
        subtitle="Your cart stays here until it is back."
        action={
          <Button asChild>
            <Link href="/">See shops near you</Link>
          </Button>
        }
      />
    );
  }
  if (!shown) return <LoadingCards />;

  return children({
    shopId,
    place,
    fulfilment,
    setFulfilment,
    lines,
    setLine,
    quote: withoutRemoved(shown.quote, lines),
    quotedFor: shown.quotedFor,
    isUpdating: quote.status === "loading",
    reload: quote.reload,
    showOrder,
  });
}

type DeliverToProps = {
  place: DeliveryPlace;
  title?: string;
};

export function DeliverTo({ place, title = "Delivering to" }: DeliverToProps) {
  return (
    <section aria-label={title} className={cn(CARD, "flex items-start gap-3")}>
      <IconCircle icon={MapPin} />
      <div className="min-w-0 flex-1">
        <p className="text-overline text-fg-secondary uppercase">{title}</p>
        <p className="text-heading-sm wrap-anywhere first-letter:uppercase">
          {place.label}
        </p>
        <p className="line-clamp-2 text-body-sm text-fg-secondary">
          {place.address}
        </p>
      </div>
      <Link
        href={changePlace(place)}
        aria-label={place.id ? "Change address" : "Change location"}
        className="-mt-2 flex min-h-11 items-center rounded-md text-label-lg text-fg-brand outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
      >
        Change
      </Link>
    </section>
  );
}

type TotalsProps = Pick<CartView, "quote" | "quotedFor" | "isUpdating">;

export function Totals({ quote, quotedFor, isUpdating }: TotalsProps) {
  const { free_delivery_above, delivery_fee } = quote;
  const isWeighed = quote.lines.some((line) => line.step !== null);

  return (
    <section
      aria-label="Price"
      aria-busy={isUpdating}
      className={cn(CARD, "flex flex-col gap-2", isUpdating && "opacity-50")}
    >
      <h2 className="mb-1 text-heading-md">Order summary</h2>
      <PriceSummary
        items={quote.items_total}
        delivery={delivery_fee}
        total={quote.grand_total}
        fulfilment={quotedFor}
        isEstimate={isWeighed}
      />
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

type NoticeProps = {
  /** Something went wrong. */
  isFailure?: boolean;
  children: string;
};

/** Why it cannot be ordered now. */
export function Notice({ isFailure = false, children }: NoticeProps) {
  return (
    <p
      role={isFailure ? "alert" : "status"}
      className={cn(
        "rounded-md border border-line-strong bg-app p-3 text-body-md shadow-lg",
        isFailure && "text-error",
      )}
    >
      {children}
    </p>
  );
}

export function itemsText(count: number) {
  return `${count} ${count === 1 ? "item" : "items"}`;
}
