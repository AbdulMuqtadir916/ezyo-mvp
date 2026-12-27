"use client";

import { Banknote, CircleCheck, Smartphone } from "lucide-react";
import { useRef, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { BAR_BUTTON, BarText } from "@/components/bottom-bar";
import { CARD } from "@/components/card";
import { Columns } from "@/components/columns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UpiDetails } from "@/components/upi-details";
import { placeOrder } from "@/lib/customer/place-order";
import { saveName } from "@/lib/customer/profile";
import {
  isPriceOf,
  PROBLEMS,
  whyBlocked,
  type PaymentMethod,
  type Quote,
  type QuoteLine,
} from "@/lib/customer/quote";
import { formatPaise } from "@/lib/money";
import { useChange } from "@/lib/use-change";
import {
  CartScreen,
  DeliverTo,
  Notice,
  Totals,
  type CartView,
} from "../cart-screen";

export function CheckoutPage() {
  return (
    <CartScreen
      title="Checkout"
      backTo={(shopId) => `/shops/${shopId}/cart`}
      needsAddress
    >
      {(view) => <Checkout {...view} />}
    </CartScreen>
  );
}

function Checkout(view: CartView) {
  const {
    shopId,
    place,
    lines,
    setLine,
    quote,
    isUpdating,
    reload,
    showOrder,
  } = view;
  const { profile, setName } = useAuth();
  const [wanted, setWanted] = useState<PaymentMethod>();
  const [name, setNameText] = useState("");
  const [nameError, setNameError] = useState<string>();
  const nameField = useRef<HTMLInputElement>(null);
  const { running, failure, run } = useChange();
  const cart = JSON.stringify(lines);
  const [failedCart, setFailedCart] = useState<string>();
  // What went wrong was about another cart.
  if (failedCart && failedCart !== cart) setFailedCart(undefined);
  const blocked = whyBlocked(quote, place.label);
  const accepted = quote.accepted_payment_methods;
  // The shop can stop taking a method while this is open.
  const method = wanted && accepted.includes(wanted) ? wanted : accepted[0];

  async function order(total: number) {
    const addressId = place.id;
    // CartScreen asks for an address first.
    if (!addressId) return;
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
          addressId,
          lines,
          method,
          total,
        }),
      );
    });
    if (isPlaced) return;
    setFailedCart(cart);
    // Show what the shop changed in the meantime.
    reload();
  }

  return (
    <Columns
      summary={<Totals quote={quote} isUpdating={isUpdating} />}
      message={
        blocked ? (
          <Notice>{blocked}</Notice>
        ) : failure && failedCart ? (
          <Notice isFailure>{failure}</Notice>
        ) : null
      }
      button={
        <Button
          variant="navy"
          className={BAR_BUTTON}
          loading={running !== undefined}
          disabled={blocked !== null || isUpdating}
          onClick={() => void order(quote.grand_total)}
        >
          <BarText title="Place order" note={METHODS[method].title} />
          <span className="text-heading-lg text-fg-brand">
            {formatPaise(quote.grand_total)}
          </span>
        </Button>
      }
    >
      <DeliverTo place={place} />
      {/* What is being ordered must not change on the way. */}
      <fieldset
        disabled={running !== undefined}
        className="flex min-w-0 flex-col gap-4"
      >
        <Payment quote={quote} method={method} onMethod={setWanted} />
        {profile?.name ? null : (
          <div className={CARD}>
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
          </div>
        )}
      </fieldset>
      <section aria-label="Order items" className={CARD}>
        <h2 className="text-heading-md">Order items ({lines.length})</h2>
        <p className="mt-1 text-body-sm text-fg-secondary">{quote.shop_name}</p>
        <ul className="-mb-3 flex flex-col">
          {quote.lines.map((line) => (
            <li
              key={`${line.product_id} ${line.size_id}`}
              className="border-b border-line py-3 last:border-0"
            >
              <Line
                line={line}
                isOrdering={running !== undefined}
                onRemove={() => {
                  const picked = lines.find((one) => isPriceOf(line, one));
                  if (picked) setLine({ ...picked, amount: 0 });
                }}
              />
            </li>
          ))}
        </ul>
      </section>
    </Columns>
  );
}

type LineProps = {
  line: QuoteLine;
  isOrdering: boolean;
  onRemove: () => void;
};

function Line({ line, isOrdering, onRemove }: LineProps) {
  const name = line.name ?? "An item";

  return (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-body-lg">{name}</p>
        {line.problem ? (
          <p className="text-body-sm text-warning">{PROBLEMS[line.problem]}</p>
        ) : (
          <p className="text-body-sm text-fg-secondary">
            {line.step === null ? line.amount : `${line.amount} ${line.unit}`} ×{" "}
            {formatPaise(line.unit_price ?? 0)}
          </p>
        )}
      </div>
      {line.problem ? (
        <Button
          variant="tertiary"
          size="md"
          aria-label={`Remove ${name}`}
          disabled={isOrdering}
          onClick={onRemove}
        >
          Remove
        </Button>
      ) : (
        <p className="text-heading-sm">{formatPaise(line.line_total ?? 0)}</p>
      )}
    </div>
  );
}

const METHODS = {
  cash: {
    title: "Cash on delivery",
    note: "Pay when your order arrives",
    icon: Banknote,
  },
  upi: {
    title: "UPI on delivery",
    note: "Pay the shop when your order arrives",
    icon: Smartphone,
  },
};

type PaymentProps = {
  quote: Quote;
  method: PaymentMethod;
  onMethod: (method: PaymentMethod) => void;
};

function Payment({ quote, method, onMethod }: PaymentProps) {
  return (
    <fieldset className={CARD}>
      <legend className="float-left mb-3 text-heading-md">
        Payment method
      </legend>
      <div className="clear-both flex flex-col gap-3">
        {quote.accepted_payment_methods.map((one) => {
          const { title, note, icon: Icon } = METHODS[one];
          return (
            <label
              key={one}
              className="group flex items-center gap-3 rounded-lg border border-line bg-surface-1 p-3 has-checked:border-primary-500 has-checked:bg-primary-50 has-focus-visible:ring-2"
            >
              <input
                type="radio"
                name="payment"
                checked={one === method}
                onChange={() => onMethod(one)}
                className="sr-only"
              />
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-100">
                <Icon aria-hidden className="size-5 text-fg-brand" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-heading-sm">{title}</span>
                <span className="block text-body-sm text-fg-secondary">
                  {note}
                </span>
              </span>
              <CircleCheck
                aria-hidden
                className="invisible size-6 shrink-0 text-fg-brand group-has-checked:visible"
              />
            </label>
          );
        })}
        {quote.accepted_payment_methods.length === 1 ? (
          <p className="text-body-md text-fg-secondary">
            {quote.shop_name} only takes {method === "cash" ? "cash" : "UPI"}.
          </p>
        ) : null}
        {method === "upi" ? (
          <UpiDetails
            shopName={quote.shop_name}
            upiId={quote.upi_id}
            qrPath={quote.upi_qr_url}
          />
        ) : null}
      </div>
    </fieldset>
  );
}
