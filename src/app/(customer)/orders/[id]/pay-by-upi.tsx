"use client";

import { Copy } from "lucide-react";
import { useSyncExternalStore } from "react";
import { CARD } from "@/components/card";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { Chip, ChipGroup } from "@/components/ui/chip";
import { UpiDetails } from "@/components/upi-details";
import type { Order } from "@/lib/customer/orders";
import {
  paymentOf,
  payOptions,
  phoneOf,
  upiStep,
  type PayOption,
} from "@/lib/customer/upi-link";
import { formatPaise } from "@/lib/money";
import { readPhone, watchPhone, writePhone } from "@/lib/phone-storage";
import { cn } from "@/lib/utils";

const LAST_APP = "ezyo.upi-app";

/** Ezyo only opens the app. It never learns whether the money was sent. */
export function PayByUpi({ order }: { order: Order }) {
  const showToast = useToast();
  const step = upiStep(order);
  if (!step) return null;

  const { shop } = order;
  const upiId = shop.upi_id;
  const amount = formatPaise(order.grand_total);
  const phone = phoneOf(navigator.userAgent, navigator.maxTouchPoints);

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      showToast("UPI ID copied");
    } catch {
      showToast("Hold the UPI ID to copy it");
    }
  }

  return (
    <section
      aria-label="Pay by UPI"
      className={cn(CARD, "flex flex-col gap-4 text-body-md")}
    >
      <h3 className="text-heading-md">Pay by UPI</h3>
      {step === "wait" ? (
        <p>You can pay here once {shop.name} has confirmed the total.</p>
      ) : (
        <>
          <p>
            Pay {amount} to {shop.name} now, or when you get your order. Ezyo
            does not see the payment, so this page stays the same after it.
          </p>
          {upiId && phone ? (
            <AppChoice
              amount={amount}
              options={payOptions(phone, paymentOf(order, upiId))}
            />
          ) : null}
          {upiId && phone ? (
            <p className="text-fg-secondary">
              No app opened, or the payment was declined? Copy the UPI ID and
              pay {amount} to it in your UPI app.
            </p>
          ) : null}
          <UpiDetails
            shopName={shop.name}
            upiId={upiId}
            qrPath={shop.upi_qr_url}
          />
          {upiId ? (
            <Button
              variant="secondary"
              size="md"
              onClick={() => void copy(upiId)}
            >
              <Copy aria-hidden />
              Copy UPI ID
            </Button>
          ) : null}
        </>
      )}
    </section>
  );
}

type AppChoiceProps = {
  amount: string;
  options: [PayOption, ...PayOption[]];
};

function AppChoice({ amount, options }: AppChoiceProps) {
  const last = useSyncExternalStore(
    watchPhone,
    () => readPhone(LAST_APP),
    () => null,
  );
  const chosen = options.find(({ id }) => id === last) ?? options[0];

  return (
    <>
      <ChipGroup label="Choose your UPI app">
        {options.map(({ id, name }) => (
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
      <Button asChild>
        <a href={chosen.href}>Pay {amount}</a>
      </Button>
    </>
  );
}
