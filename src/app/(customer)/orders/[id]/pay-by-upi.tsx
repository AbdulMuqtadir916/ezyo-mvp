"use client";

import { Copy } from "lucide-react";
import Image from "next/image";
import { CARD } from "@/components/card";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import type { Order } from "@/lib/customer/orders";
import { upiStep } from "@/lib/customer/upi-step";
import { formatPaise } from "@/lib/money";
import { splitPhone } from "@/lib/phone";
import { photoUrl } from "@/lib/shop/photos";
import { cn } from "@/lib/utils";

/**
 * How to pay the shop. There is no button that opens a UPI app: the apps decline payments
 * that start from a link (ADR-026).
 */
export function PayByUpi({ order }: { order: Order }) {
  const step = upiStep(order);
  if (!step) return null;

  const { name, upi_phone, upi_id, upi_qr_url } = order.shop;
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
            Open your UPI app and pay {formatPaise(order.grand_total)} to {name}{" "}
            now, or when you get your order. Check the name in the app before
            you pay.
          </p>
          {upi_phone ? (
            // Without +91, as people type it in a UPI app.
            <PayTo label="Phone number" text={splitPhone(upi_phone).number} />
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

function PayTo({ label, text }: { label: string; text: string }) {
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
    <div className="flex items-center gap-3 rounded-lg border border-line bg-surface-1 p-4">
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
  );
}
