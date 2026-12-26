"use client";

import { BadgeIndianRupee, Copy } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CARD } from "@/components/card";
import { EmptyState } from "@/components/empty-state";
import { ListPage } from "@/components/list-page";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { dayInIndia, formatDate } from "@/lib/dates";
import { formatPaise } from "@/lib/money";
import { formatDay } from "@/lib/shop/orders";
import {
  loadPayTo,
  loadSubscription,
  markPaid,
  standingOf,
  type Subscription,
} from "@/lib/shop/subscription";
import { useLoad } from "@/lib/use-load";
import { useNow } from "@/lib/use-now";
import { useRegularly } from "@/lib/use-regularly";
import { cn } from "@/lib/utils";
import { QuestionSheet } from "../question-sheet";
import { LoadFailed, LoadingRows, ShopGate } from "../shop-gate";

/** What the shop pays Ezyo, and until when it is paid. */
export function ShopSubscription() {
  return (
    <ShopGate title="Subscription" backHref="/shop/manage" needs="owner">
      {(shop) => <SubscriptionOf key={shop.id} shopId={shop.id} />}
    </ShopGate>
  );
}

type PayTo = Awaited<ReturnType<typeof loadPayTo>>;

function SubscriptionOf({ shopId }: { shopId: string }) {
  const loaded = useLoad(shopId, async () => {
    const [subscription, payTo] = await Promise.all([
      loadSubscription(shopId),
      loadPayTo(),
    ]);
    return { subscription, payTo };
  });
  // Ezyo can confirm the payment while the screen is open.
  useRegularly(loaded.reload);

  // Someone who comes back from their UPI app can be without internet for a moment.
  const [latest, setLatest] = useState(loaded.data);
  if (loaded.data && loaded.data !== latest) setLatest(loaded.data);

  let content: ReactNode;
  if (latest?.subscription) {
    content = (
      <Details
        shopId={shopId}
        subscription={latest.subscription}
        payTo={latest.payTo}
        onPaid={loaded.reload}
      />
    );
  } else if (latest) {
    content = (
      <EmptyState
        icon={BadgeIndianRupee}
        title="No subscription yet"
        subtitle="Ask Ezyo to start it. Customers can't see your shop before that."
      />
    );
  } else if (loaded.status === "error") {
    content = (
      <LoadFailed
        title="We could not load your subscription"
        retry={loaded.reload}
      />
    );
  } else {
    content = <LoadingRows />;
  }

  return (
    <ListPage title="Subscription" backHref="/shop/manage">
      {content}
    </ListPage>
  );
}

type DetailsProps = {
  shopId: string;
  subscription: Subscription;
  payTo: PayTo;
  onPaid: () => void;
};

function Details({ shopId, subscription, payTo, onPaid }: DetailsProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const showToast = useToast();
  const [isAsking, setAsking] = useState(false);
  const { status, paid_until, monthly_amount, owner_marked_paid_at } =
    subscription;
  const { title, text, isDue } = standingOf(subscription, dayInIndia(useNow()));
  const isSent = status === "payment_sent";
  const amount = formatPaise(monthly_amount);

  // The button that was just used is gone. A keyboard or a screen reader goes on from here.
  useEffect(() => {
    if (document.activeElement === document.body) {
      heading.current?.focus({ preventScroll: true });
    }
  }, [status]);

  async function copy(upiId: string) {
    try {
      await navigator.clipboard.writeText(upiId);
      showToast("UPI ID copied");
    } catch {
      showToast("Hold the UPI ID to copy it");
    }
  }

  async function notify() {
    await markPaid(shopId);
    showToast("Ezyo will check your payment");
    onPaid();
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <section aria-label="Status" className={cn(CARD, "flex flex-col gap-1")}>
        <h2
          ref={heading}
          tabIndex={-1}
          className="text-heading-xl text-balance outline-none"
        >
          {title}
        </h2>
        <p className="text-body-md">{text}</p>
      </section>

      <div className={cn(CARD, "py-1")}>
        <Facts>
          <Fact label="Paid until">
            {paid_until ? formatDate(paid_until) : "Not paid yet"}
          </Fact>
          <Fact label="Amount">{amount} a month</Fact>
        </Facts>
      </div>

      <section className={cn(CARD, "flex flex-col gap-3")}>
        <h2 className="text-heading-md">Pay by UPI</h2>
        {payTo.upiId ? (
          <Facts>
            <Fact label="UPI ID">
              {payTo.upiId}
              <Button
                variant="secondary"
                size="md"
                aria-label="Copy UPI ID"
                onClick={() => void copy(payTo.upiId ?? "")}
              >
                <Copy aria-hidden />
                Copy
              </Button>
            </Fact>
            {payTo.name ? <Fact label="Name">{payTo.name}</Fact> : null}
          </Facts>
        ) : (
          <p className="text-body-md">Ask Ezyo where to send the money.</p>
        )}
        {isSent && owner_marked_paid_at ? (
          <p className="text-body-md text-fg-secondary">
            You told Ezyo on {formatDay(owner_marked_paid_at)}.
          </p>
        ) : (
          <Button
            variant={isDue ? "primary" : "secondary"}
            onClick={() => setAsking(true)}
          >
            Paid, notify Ezyo
          </Button>
        )}
      </section>

      {isAsking && !isSent ? (
        <QuestionSheet
          title="Have you paid?"
          button="Yes, notify Ezyo"
          save={notify}
          onClose={() => setAsking(false)}
        >
          {() => (
            <p className="text-body-md">
              Ezyo looks for {amount} from you. When it is there, your
              subscription goes on for a month.
            </p>
          )}
        </QuestionSheet>
      ) : null}
    </div>
  );
}

function Facts({ children }: { children: ReactNode }) {
  return <dl className="text-body-md">{children}</dl>;
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-13 items-center justify-between gap-4 border-t border-line py-2 first:border-t-0">
      <dt className="shrink-0 text-fg-secondary">{label}</dt>
      <dd className="flex min-w-0 items-center gap-3 text-right wrap-anywhere">
        {children}
      </dd>
    </div>
  );
}
