"use client";

import { MapPin, ShoppingCart, Store } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useTransition,
} from "react";
import { useAuth } from "@/components/auth-provider";
import { EmptyState } from "@/components/empty-state";
import { PriceSummary } from "@/components/price-summary";
import { LoadFailed, LoadingCards } from "@/components/signed-in";
import { TopBar } from "@/components/top-bar";
import { Button } from "@/components/ui/button";
import { Chip, ChipGroup } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { Stepper } from "@/components/ui/stepper";
import { UpiDetails } from "@/components/upi-details";
import { WithAddress } from "@/components/with-address";
import type { Address } from "@/lib/customer/addresses";
import { isId } from "@/lib/customer/browse";
import { MOST_OF_ONE, useCart, type CartLine } from "@/lib/customer/cart";
import {
  findLostOrder,
  forgetAttempt,
  isSameCart,
  placeOrder,
} from "@/lib/customer/place-order";
import { saveName } from "@/lib/customer/profile";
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
import { useChange } from "@/lib/use-change";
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
  const router = useRouter();
  const { profile, setName } = useAuth();
  const { lines, setLine, clear } = useCart(shopId);
  const [wanted, setWanted] = useState<PaymentMethod>();
  const [name, setNameText] = useState("");
  const [nameError, setNameError] = useState<string>();
  const nameField = useRef<HTMLInputElement>(null);
  const { running, failure, run } = useChange();
  const [isLeaving, startLeaving] = useTransition();
  const isEmpty = lines.length === 0;
  const quote = useLoad(
    isEmpty ? null : `${shopId} ${address.id} ${JSON.stringify(lines)}`,
    () => loadQuote(shopId, address.id, lines),
  );
  // While a changed cart is worked out, the last answer stays on screen.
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

  const isUpdating = quote.status === "loading";
  const blocked = whyBlocked(shown, address.label);
  const accepted = shown.accepted_payment_methods;
  // The shop can stop taking a method while this is open.
  const method = wanted && accepted.includes(wanted) ? wanted : accepted[0];

  async function order(total: number) {
    const newName = name.trim();
    if (!profile?.name && !newName) {
      setNameError("Enter your name, so the shop knows who ordered.");
      nameField.current?.focus();
      return;
    }
    const isPlaced = await run("order", async () => {
      if (profile && !profile.name) {
        await saveName(profile.id, newName);
        setName(newName);
      }
      showOrder(
        await placeOrder({
          shopId,
          addressId: address.id,
          lines,
          method,
          total,
        }),
      );
    });
    // Show what the shop changed in the meantime.
    if (!isPlaced) quote.reload();
  }

  return (
    <div className="flex flex-col gap-6 p-4">
      <DeliverTo address={address} />
      {/* What is being ordered must not change on the way. */}
      <fieldset
        disabled={running !== undefined}
        className="flex min-w-0 flex-col gap-6"
      >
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
        <Payment quote={shown} method={method} onMethod={setWanted} />
        {profile?.name ? null : (
          <Input
            ref={nameField}
            required
            label="Your name, for the shop"
            autoComplete="name"
            maxLength={60}
            value={name}
            error={nameError}
            onChange={(event) => {
              setNameText(event.target.value);
              setNameError(undefined);
            }}
          />
        )}
      </fieldset>
      <div className="flex flex-col gap-3">
        {blocked ? (
          <p
            role="status"
            className="rounded-md border border-line bg-surface-1 p-3 text-body-md"
          >
            {blocked}
          </p>
        ) : null}
        {failure ? (
          <p role="alert" className="text-body-md text-error">
            {failure}
          </p>
        ) : null}
        <Button
          size="xl"
          loading={running !== undefined}
          disabled={blocked !== null || isUpdating}
          onClick={() => void order(shown.grand_total)}
        >
          Place order · {formatPaise(shown.grand_total)}
        </Button>
      </div>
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

const METHODS = { cash: "Cash", upi: "UPI" };

type PaymentProps = {
  quote: Quote;
  method: PaymentMethod;
  onMethod: (method: PaymentMethod) => void;
};

function Payment({ quote, method, onMethod }: PaymentProps) {
  return (
    <section aria-label="Payment" className="flex flex-col gap-3">
      <ChipGroup label="Pay the shop when your order arrives">
        {quote.accepted_payment_methods.map((one) => (
          <Chip
            key={one}
            type="radio"
            name="payment"
            checked={one === method}
            onChange={() => onMethod(one)}
          >
            {METHODS[one]}
          </Chip>
        ))}
      </ChipGroup>
      {method === "upi" ? (
        <UpiDetails
          shopName={quote.shop_name}
          upiId={quote.upi_id}
          qrPath={quote.upi_qr_url}
        />
      ) : null}
    </section>
  );
}
