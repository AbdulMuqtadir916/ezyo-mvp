"use client";

import { Copy } from "lucide-react";
import Image from "next/image";
import { useSyncExternalStore, type ReactNode } from "react";
import { CARD } from "@/components/card";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { Chip, ChipGroup } from "@/components/ui/chip";
import type { Order } from "@/lib/customer/orders";
import { leftToPay } from "@/lib/customer/rider";
import { appLink, phoneOf, UPI_APPS } from "@/lib/customer/upi-apps";
import { upiStep } from "@/lib/customer/upi-step";
import { formatPaise } from "@/lib/money";
import { splitPhone } from "@/lib/phone";
import { readPhone, watchPhone, writePhone } from "@/lib/phone-storage";
import { photoUrl } from "@/lib/shop/photos";
import { cn } from "@/lib/utils";

const LAST_APP = "ezyo.upi-app";

/** How to pay the shop. Ezyo never learns whether the money was sent. */
export function PayByUpi({ order }: { order: Order }) {
  const step = upiStep(order);
  if (!step) return null;

  const { name, upi_phone, upi_id, upi_qr_url } = order.shop;
  const amount = formatPaise(leftToPay(order));
  // Without +91, as people type it in a UPI app.
  const number = upi_phone ? splitPhone(upi_phone).number : null;
  return (
    <section
      aria-label="Pay by UPI"
      className={cn(CARD, "flex flex-col gap-4 text-body-md")}
    >
      <h3 className="text-heading-md">Pay by UPI</h3>
      {step === "wait" ? (
        <p>You can pay here once {name} has confirmed the total.</p>
      ) : (
        <>
          <p>
            Open your UPI app and pay {amount} to {name} now, or when you get
            your order. Check the name in the app before you pay.
          </p>
          {number ? (
            <PayTo label="Phone number" text={number}>
              <OpenApp number={number} amount={amount} />
            </PayTo>
          ) : null}
          {upi_id ? <PayTo label="UPI ID" text={upi_id} /> : null}
          {upi_qr_url ? (
            <Image
              src={photoUrl(upi_qr_url)}
              alt={`UPI QR code of ${name}`}
              width={120}
              height={120}
              unoptimized
              className="size-30 rounded-md"
            />
          ) : null}
          <p className="text-fg-secondary">
            Ezyo does not see the payment, so this page stays the same after it.
          </p>
        </>
      )}
    </section>
  );
}

type PayToProps = { label: string; text: string; children?: ReactNode };

function PayTo({ label, text, children }: PayToProps) {
  const showToast = useToast();

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} copied`);
    } catch {
      showToast("Hold the text to copy it");
    }
  }

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-line bg-surface-1 p-4">
      <div className="flex items-center gap-3">
        <p className="min-w-0 flex-1">
          {label}
          <span className="block text-heading-sm break-all select-all">
            {text}
          </span>
        </p>
        <Button
          variant="secondary"
          size="md"
          aria-label={`Copy ${label}`}
          onClick={() => void copy()}
        >
          <Copy aria-hidden />
          Copy
        </Button>
      </div>
      {children}
    </div>
  );
}

/**
 * Copies the number and opens the app, where the customer pastes it. The app can't get the
 * number or the amount from us: it declines payments that start from a link (ADR-026).
 */
function OpenApp({ number, amount }: { number: string; amount: string }) {
  const showToast = useToast();
  const last = useSyncExternalStore(
    watchPhone,
    () => readPhone(LAST_APP),
    () => null,
  );
  const phone = phoneOf(navigator.userAgent, navigator.maxTouchPoints);
  if (!phone) return null;

  const chosen = UPI_APPS.find(({ id }) => id === last) ?? UPI_APPS[0];
  const href = appLink(chosen, phone);

  async function pay() {
    try {
      await navigator.clipboard.writeText(number);
      showToast(`Number copied. Paste it in ${chosen.name}`);
    } catch {
      showToast(`Type the number in ${chosen.name}`);
    }
    // Only now: a page in the background may not copy.
    window.location.assign(href);
  }

  return (
    <>
      <ChipGroup label="Choose your UPI app">
        {UPI_APPS.map(({ id, name }) => (
          <Chip
            key={id}
            type="radio"
            name="upi-app"
            checked={id === chosen.id}
            onChange={() => writePhone(LAST_APP, id)}
            className="min-h-11"
          >
            {name}
          </Chip>
        ))}
      </ChipGroup>
      <Button onClick={() => void pay()}>Pay with {chosen.name}</Button>
      <p className="text-body-sm text-fg-secondary">
        This copies the number and opens {chosen.name}. Paste the number there
        and enter {amount}.
      </p>
    </>
  );
}
