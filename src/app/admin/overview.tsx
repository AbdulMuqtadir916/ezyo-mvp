"use client";

import { Phone, TriangleAlert } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Stat } from "@/app/shop/dashboard/dashboard";
import { QuestionSheet } from "@/app/shop/question-sheet";
import { LoadFailed, LoadingRows } from "@/app/shop/shop-gate";
import { CARD } from "@/components/card";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  confirmPayment,
  hasJobStopped,
  isLate,
  LATE_MINUTES,
  loadOverview,
  minutesWaiting,
  paymentsToConfirm,
  paymentState,
  type WaitingOrder,
} from "@/lib/admin/overview";
import type { AdminShop } from "@/lib/admin/shops";
import { dayInIndia, formatDate } from "@/lib/dates";
import { formatPaise } from "@/lib/money";
import { COMPLETED, formatDay } from "@/lib/shop/orders";
import { useLoad } from "@/lib/use-load";
import { useNow } from "@/lib/use-now";
import { useRegularly } from "@/lib/use-regularly";
import { cn } from "@/lib/utils";

/** What needs Ezyo now: orders that wait, payments, and which shops have paid. */
export function Overview() {
  const loaded = useLoad("overview", () => loadOverview());
  useRegularly(loaded.reload);
  const now = useNow();
  const [opened, setOpened] = useState<{
    shopId: string;
    /** From when it was opened, so that a colleague's payment is not confirmed again. */
    paidUntil: string | null;
  }>();
  const open = ({ id, subscription }: AdminShop) =>
    setOpened({ shopId: id, paidUntil: subscription?.paid_until ?? null });

  // A moment without internet does not take the numbers away, but says so.
  const [latest, setLatest] = useState(loaded.data);
  if (loaded.data && loaded.data !== latest) setLatest(loaded.data);

  if (!latest) {
    return loaded.status === "error" ? (
      <LoadFailed
        title="We could not load the dashboard"
        retry={loaded.reload}
      />
    ) : (
      <LoadingRows />
    );
  }

  const { shops, waiting, today } = latest;
  const late = waiting.filter((order) => isLate(order, now));
  const payments = paymentsToConfirm(shops);
  const openedShop = shops.find(({ id }) => id === opened?.shopId);
  const completed = today.filter(({ status }) =>
    COMPLETED.includes(status),
  ).length;
  const ended = today.filter(({ status }) =>
    ["rejected", "cancelled"].includes(status),
  ).length;

  return (
    <div className="flex flex-col gap-8 p-4">
      {loaded.status === "error" ? (
        <Warning>
          This is not up to date. Check your internet connection.
        </Warning>
      ) : null}
      {hasJobStopped(latest) ? (
        <Warning>
          Late orders are not cancelled any more. Tell the developers: the job
          in the database has stopped.
        </Warning>
      ) : null}

      {late.length > 0 ? (
        <Section title={`Waiting over ${LATE_MINUTES} minutes`}>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {late.map((order) => (
              <li key={order.id}>
                <LateOrder
                  order={order}
                  shop={shops.find(({ id }) => id === order.shop_id)}
                  now={now}
                />
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      <Section title="Today">
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat
            label="Orders"
            value={today.length}
            note={`${today.length - completed - ended} still open`}
          />
          <Stat
            label="Completed"
            value={completed}
            note={`${ended} rejected or cancelled`}
          />
          <Stat
            label="Not answered"
            value={waiting.length}
            note={
              late.length > 0
                ? `${late.length} over ${LATE_MINUTES} minutes`
                : `None over ${LATE_MINUTES} minutes`
            }
          />
          <Stat
            label="Payments"
            value={payments.length}
            note="Waiting for you"
          />
        </dl>
      </Section>

      {payments.length > 0 ? (
        <Section title="Payments to confirm">
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {payments.map((shop) => (
              <li key={shop.id} className={cn(CARD, "flex items-center gap-3")}>
                <span className="flex min-w-0 flex-1 flex-col gap-1 wrap-anywhere">
                  <span className="text-heading-sm">{shop.name}</span>
                  <span className="text-body-md text-fg-secondary">
                    {formatPaise(shop.subscription?.monthly_amount ?? 0)}, told
                    us{" "}
                    {formatDay(shop.subscription?.owner_marked_paid_at ?? "")}
                  </span>
                </span>
                <Button
                  size="md"
                  aria-label={`Confirm the payment of ${shop.name}`}
                  onClick={() => open(shop)}
                >
                  Confirm
                </Button>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      <Section title="Subscriptions">
        {shops.length === 0 ? (
          <p className={cn(CARD, "text-body-md text-fg-secondary")}>
            No shops yet. Add the first one under Shops.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {shops.map((shop) => {
              const { text, isDue } = paymentState(
                shop.subscription,
                dayInIndia(now),
              );
              return (
                <li
                  key={shop.id}
                  className={cn(CARD, "flex items-center gap-3 py-2")}
                >
                  <span className="flex min-w-0 flex-1 flex-col wrap-anywhere">
                    <span className="text-heading-sm">{shop.name}</span>
                    <span
                      className={
                        isDue
                          ? "text-body-md text-warning"
                          : "text-body-md text-fg-secondary"
                      }
                    >
                      {text}
                    </span>
                  </span>
                  <Button
                    variant="tertiary"
                    size="md"
                    className="px-0"
                    aria-label={`Add a month for ${shop.name}`}
                    onClick={() => open(shop)}
                  >
                    Add a month
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      {opened && openedShop ? (
        <PaymentSheet
          key={opened.shopId}
          shop={openedShop}
          seenPaidUntil={opened.paidUntil}
          onSaved={loaded.reload}
          onClose={() => setOpened(undefined)}
        />
      ) : null}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-heading-md">{title}</h2>
      {children}
    </section>
  );
}

function Warning({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className={cn(
        CARD,
        "flex items-center gap-3 border border-warning text-body-md",
      )}
    >
      <TriangleAlert aria-hidden className="size-6 shrink-0 text-warning" />
      {children}
    </p>
  );
}

type LateOrderProps = {
  order: WaitingOrder;
  /** Missing for a moment when the shop was only just added. */
  shop: AdminShop | undefined;
  now: number;
};

function LateOrder({ order, shop, now }: LateOrderProps) {
  return (
    <div className={cn(CARD, "flex items-center gap-3 border border-warning")}>
      <span className="flex min-w-0 flex-1 flex-col gap-1 wrap-anywhere">
        <span className="text-heading-sm">{shop?.name ?? "A new shop"}</span>
        <span className="text-body-md">
          <strong className="font-semibold text-warning">
            {minutesWaiting(order, now)} min
          </strong>{" "}
          · {formatPaise(order.grand_total)}
        </span>
      </span>
      {shop ? (
        <Button asChild size="md">
          <a href={`tel:${shop.owner.phone}`}>
            <Phone aria-hidden />
            Call
            <span className="sr-only">{shop.name}</span>
          </a>
        </Button>
      ) : null}
    </div>
  );
}

type PaymentSheetProps = {
  shop: AdminShop;
  /** The last paid day when the sheet was opened. */
  seenPaidUntil: string | null;
  onSaved: () => void;
  onClose: () => void;
};

function PaymentSheet({
  shop,
  seenPaidUntil,
  onSaved,
  onClose,
}: PaymentSheetProps) {
  const showToast = useToast();
  const [note, setNote] = useState("");
  const { subscription } = shop;

  return (
    <QuestionSheet
      title={`Has ${shop.name} paid?`}
      button="Yes, add a month"
      save={async () => {
        const until = await confirmPayment(shop.id, seenPaidUntil, note);
        showToast(`Paid until ${formatDate(until)}`);
        onSaved();
      }}
      onClose={onClose}
    >
      {() => (
        <>
          <p className="text-body-md">
            Look for {formatPaise(subscription?.monthly_amount ?? 0)} on
            Ezyo&apos;s account first.{" "}
            {subscription?.paid_until
              ? `It was paid until ${formatDate(subscription.paid_until)}.`
              : "It is the first payment."}
          </p>
          <Input
            label="Note, such as the UPI reference (optional)"
            autoComplete="off"
            maxLength={100}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </>
      )}
    </QuestionSheet>
  );
}
