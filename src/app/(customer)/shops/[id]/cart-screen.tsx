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
import { BottomBar } from "@/components/bottom-bar";
import { EmptyState } from "@/components/empty-state";
import { PriceSummary } from "@/components/price-summary";
import { LoadFailed, LoadingCards } from "@/components/signed-in";
import { TopBar } from "@/components/top-bar";
import { Button } from "@/components/ui/button";
import { WithAddress } from "@/components/with-address";
import type { Address } from "@/lib/customer/addresses";
import { isId } from "@/lib/customer/browse";
import { useCart, type CartLine } from "@/lib/customer/cart";
import {
  findLostOrder,
  forgetAttempt,
  isSameCart,
} from "@/lib/customer/place-order";
import { loadQuote, type Quote } from "@/lib/customer/quote";
import { formatPaise } from "@/lib/money";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";

export type CartView = {
  shopId: string;
  address: Address;
  lines: CartLine[];
  setLine: (line: CartLine) => void;
  /** What it costs. While a changed cart is worked out, this is the last answer. */
  quote: Quote;
  isUpdating: boolean;
  reload: () => void;
  showOrder: (order: { id: string; changesLost: boolean }) => void;
};

type CartScreenProps = {
  title: string;
  backTo: (shopId: string) => string;
  children: (view: CartView) => ReactNode;
};

/** What the cart and the checkout share: both show the cart as the database sees it now. */
export function CartScreen({ title, backTo, children }: CartScreenProps) {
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
      />
      <main className="flex flex-1 flex-col bg-app-alt">
        {known ? (
          <WithAddress>
            {(address) => (
              <Quoted key={id} shopId={id} address={address}>
                {children}
              </Quoted>
            )}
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

type QuotedProps = Pick<CartView, "shopId" | "address"> &
  Pick<CartScreenProps, "children">;

function Quoted({ shopId, address, children }: QuotedProps) {
  const router = useRouter();
  const { lines, setLine, clear } = useCart(shopId);
  const [isLeaving, startLeaving] = useTransition();
  const isEmpty = lines.length === 0;
  const quote = useLoad(
    isEmpty ? null : `${shopId} ${address.id} ${JSON.stringify(lines)}`,
    () => loadQuote(shopId, address.id, lines),
  );
  const [last, setLast] = useState<Quote>();
  if (quote.data && quote.data !== last) setLast(quote.data);
  const shown = quote.data ?? last;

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
      showOrder({ id, changesLost: !isSameCart(sent, address.id, lines) });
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
  if (!shown) return <LoadingCards />;

  return children({
    shopId,
    address,
    lines,
    setLine,
    quote: shown,
    isUpdating: quote.status === "loading",
    reload: quote.reload,
    showOrder,
  });
}

type CartColumnsProps = {
  children: ReactNode;
  /** The total and what stands in the way. Beside the rest on a wide screen. */
  summary: ReactNode;
  /** The BottomBar button. On a wide screen it is under the summary. */
  button: ReactNode;
};

export function CartColumns({ children, summary, button }: CartColumnsProps) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col lg:grid lg:max-w-6xl lg:flex-none lg:grid-cols-[1fr_24rem] lg:items-start">
      <div className="flex min-w-0 flex-col gap-4 p-4">{children}</div>
      {/* "contents" keeps the button at the bottom of the whole page on a phone. */}
      <div className="contents lg:sticky lg:top-36 lg:block">
        <div className="flex flex-col gap-4 px-4 pb-4 lg:pt-4 lg:pb-0">
          {summary}
        </div>
        <BottomBar className="lg:static">{button}</BottomBar>
      </div>
    </div>
  );
}

/** A white card on the grey page. */
export const CARD = "rounded-xl bg-app p-4";

export function DeliverTo({ address }: { address: Address }) {
  return (
    <section
      aria-label="Delivering to"
      className={cn(CARD, "flex items-start gap-3")}
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-50">
        <MapPin aria-hidden className="size-5 text-fg-brand" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-overline text-fg-secondary uppercase">
          Delivering to
        </p>
        <p className="text-heading-sm wrap-anywhere">{address.label}</p>
        <p className="line-clamp-2 text-body-sm text-fg-secondary">
          {address.address}
        </p>
      </div>
      <Link
        href="/address"
        aria-label="Change address"
        className="-mt-2 flex min-h-11 items-center rounded-md text-label-lg text-fg-brand outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
      >
        Change
      </Link>
    </section>
  );
}

export function Totals({
  quote,
  isUpdating,
}: {
  quote: Quote;
  isUpdating: boolean;
}) {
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

/** Why it cannot be ordered now. */
export function Blocked({ children }: { children: string }) {
  return (
    <p
      role="status"
      className="rounded-md border border-line-strong bg-app p-3 text-body-md"
    >
      {children}
    </p>
  );
}

export function itemsText(count: number) {
  return `${count} ${count === 1 ? "item" : "items"}`;
}
