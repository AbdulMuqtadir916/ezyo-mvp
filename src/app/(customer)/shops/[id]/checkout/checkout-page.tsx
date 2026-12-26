"use client";

import {
  Banknote,
  CircleCheck,
  Navigation,
  Smartphone,
  Store,
  Truck,
  type LucideIcon,
} from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/components/auth-provider";
import { BAR_BUTTON, BarText } from "@/components/bottom-bar";
import { CARD, IconCircle } from "@/components/card";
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
import { directionsHref, type Fulfilment } from "@/lib/shop/orders";
import { useChange } from "@/lib/use-change";
import { cn } from "@/lib/utils";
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
    fulfilment,
    setFulfilment,
    lines,
    setLine,
    quote,
    quotedFor,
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
  const blocked = whyBlocked(quote, place.label, quotedFor);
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
          fulfilment,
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
      summary={
        <Totals quote={quote} quotedFor={quotedFor} isUpdating={isUpdating} />
      }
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
          <BarText title="Place order" note={payTitle(method, quotedFor)} />
          <span className="text-heading-lg text-fg-brand">
            {formatPaise(quote.grand_total)}
          </span>
        </Button>
      }
    >
      {/* What is being ordered must not change on the way. */}
      <fieldset
        disabled={running !== undefined}
        className="flex min-w-0 flex-col gap-4"
      >
        <HowToGetIt fulfilment={fulfilment} onChoose={setFulfilment} />
        {fulfilment === "pickup" ? (
          <>
            <CollectAt quote={quote} />
            {/* The address counts for a pickup too, so it can be changed here. */}
            {quote.blocked_by === "address" ? (
              <DeliverTo place={place} title="Your address" />
            ) : null}
          </>
        ) : (
          <DeliverTo place={place} />
        )}
        <Payment
          quote={quote}
          method={method}
          fulfilment={fulfilment}
          onMethod={setWanted}
        />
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

const KINDS = [
  {
    kind: "delivery",
    title: "Delivery",
    note: "The shop brings it to you",
    icon: Truck,
  },
  {
    kind: "pickup",
    title: "Self pickup",
    note: "You collect it, with no delivery fee",
    icon: Store,
  },
] as const;

type HowToGetItProps = {
  fulfilment: Fulfilment;
  onChoose: (fulfilment: Fulfilment) => void;
};

function HowToGetIt({ fulfilment, onChoose }: HowToGetItProps) {
  return (
    <Choices legend="How do you want to get it?">
      {KINDS.map(({ kind, ...text }) => (
        <Choice
          key={kind}
          name="fulfilment"
          isChosen={kind === fulfilment}
          onChoose={() => onChoose(kind)}
          {...text}
        />
      ))}
    </Choices>
  );
}

function CollectAt({ quote }: { quote: Quote }) {
  const { shop_name, shop_address, shop_lat: lat, shop_lng: lng } = quote;
  return (
    <section
      aria-label="Collect at"
      className={cn(CARD, "flex items-start gap-3")}
    >
      <IconCircle icon={Store} />
      <div className="min-w-0 flex-1">
        <p className="text-overline text-fg-secondary uppercase">Collect at</p>
        <p className="text-heading-sm wrap-anywhere">{shop_name}</p>
        <p className="text-body-sm wrap-anywhere text-fg-secondary">
          {shop_address}
        </p>
        <p className="text-body-sm text-fg-secondary">
          Come when your order says “Ready for pickup”.
        </p>
        {lat !== null && lng !== null ? (
          <Button asChild variant="secondary" size="md" className="mt-3">
            <a
              href={directionsHref({ lat, lng })}
              target="_blank"
              rel="noreferrer"
            >
              <Navigation aria-hidden />
              Directions <span className="sr-only">(opens in a new tab)</span>
            </a>
          </Button>
        ) : null}
      </div>
    </section>
  );
}

const METHODS = {
  cash: { title: "Cash", note: "Pay", icon: Banknote },
  upi: { title: "UPI", note: "Pay the shop", icon: Smartphone },
};
const payTitle = (method: PaymentMethod, fulfilment: Fulfilment) =>
  `${METHODS[method].title} on ${fulfilment}`;

type PaymentProps = {
  quote: Quote;
  method: PaymentMethod;
  fulfilment: Fulfilment;
  onMethod: (method: PaymentMethod) => void;
};

function Payment({ quote, method, fulfilment, onMethod }: PaymentProps) {
  const when =
    fulfilment === "pickup" ? "when you collect it" : "when your order arrives";
  return (
    <Choices legend="Payment method">
      {quote.accepted_payment_methods.map((one) => (
        <Choice
          key={one}
          name="payment"
          title={payTitle(one, fulfilment)}
          note={`${METHODS[one].note} ${when}`}
          icon={METHODS[one].icon}
          isChosen={one === method}
          onChoose={() => onMethod(one)}
        />
      ))}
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
    </Choices>
  );
}

function Choices({
  legend,
  children,
}: {
  legend: string;
  children: ReactNode;
}) {
  return (
    <fieldset className={CARD}>
      <legend className="float-left mb-3 text-heading-md">{legend}</legend>
      <div className="clear-both flex flex-col gap-3">{children}</div>
    </fieldset>
  );
}

type ChoiceProps = {
  name: string;
  title: string;
  note: string;
  icon: LucideIcon;
  isChosen: boolean;
  onChoose: () => void;
};

function Choice(props: ChoiceProps) {
  const { name, title, note, icon: Icon, isChosen, onChoose } = props;
  return (
    <label className="group flex items-center gap-3 rounded-lg border border-line bg-surface-1 p-3 has-checked:border-primary-500 has-checked:bg-primary-50 has-focus-visible:ring-2">
      <input
        type="radio"
        name={name}
        checked={isChosen}
        onChange={onChoose}
        className="sr-only"
      />
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-100">
        <Icon aria-hidden className="size-5 text-fg-brand" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-heading-sm">{title}</span>
        <span className="block text-body-sm text-fg-secondary">{note}</span>
      </span>
      <CircleCheck
        aria-hidden
        className="invisible size-6 shrink-0 text-fg-brand group-has-checked:visible"
      />
    </label>
  );
}
