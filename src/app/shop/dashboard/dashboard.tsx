"use client";

import type { ReactNode } from "react";
import { CARD } from "@/components/card";
import { WidePage } from "@/components/list-page";
import { formatPaise } from "@/lib/money";
import {
  endedText,
  formatSeconds,
  loadNumbers,
  type Numbers,
} from "@/lib/shop/numbers";
import { useOrderChanges } from "@/lib/shop/order-changes";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";
import { LoadFailed, LoadingRows, ShopGate } from "../shop-gate";

export function Dashboard() {
  return (
    <ShopGate
      frame={WidePage}
      title="Dashboard"
      backHref="/shop/manage"
      needs="owner"
    >
      {(shop) => <NumbersOfShop key={shop.id} shopId={shop.id} />}
    </ShopGate>
  );
}

function NumbersOfShop({ shopId }: { shopId: string }) {
  const numbers = useLoad(shopId, () => loadNumbers(shopId));
  // Also when the phone wakes up: the numbers of yesterday are not those of today.
  useOrderChanges(`orders:${shopId}`, numbers.reload);

  let content: ReactNode;
  if (numbers.status === "loading") {
    content = <LoadingRows />;
  } else if (numbers.status === "error") {
    content = (
      <LoadFailed
        title="We could not load the numbers"
        retry={numbers.reload}
      />
    );
  } else {
    const { today, week } = numbers.data;
    content = (
      <div className="grid gap-x-6 gap-y-8 p-4 md:grid-cols-2">
        <Period title="Today" numbers={today} empty="No orders yet today." />
        <Period
          title="This week"
          note="From Monday"
          numbers={week}
          empty="No orders yet this week."
        />
        <p className="text-body-sm text-fg-secondary md:col-span-2">
          An order counts for the day it was placed. The value includes the
          delivery fee.
        </p>
      </div>
    );
  }

  return (
    <WidePage title="Dashboard" backHref="/shop/manage">
      {content}
    </WidePage>
  );
}

type PeriodProps = {
  title: string;
  note?: string;
  numbers: Numbers;
  empty: string;
};

function Period({ title, note, numbers, empty }: PeriodProps) {
  const { orders, delivered, delivered_value, seconds_to_accept, ended } =
    numbers;
  const notCompleted = ended.reduce((sum, one) => sum + one.orders, 0);
  const open = orders - delivered - notCompleted;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-heading-md">{title}</h2>
        {note ? <p className="text-body-sm text-fg-secondary">{note}</p> : null}
      </div>
      {orders === 0 ? (
        <p className={cn(CARD, "text-body-md text-fg-secondary")}>{empty}</p>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3">
            <Stat label="Orders" value={orders} note={`${open} still open`} />
            <Stat
              label="Completed value"
              value={formatPaise(delivered_value)}
              note={delivered === 1 ? "1 order" : `${delivered} orders`}
            />
            <Stat
              label="Time to accept"
              value={
                seconds_to_accept === null
                  ? "–"
                  : formatSeconds(seconds_to_accept)
              }
              note={
                seconds_to_accept === null ? "None accepted yet" : "On average"
              }
            />
            <Stat
              label="Not completed"
              value={notCompleted}
              note="Rejected or cancelled"
            />
          </dl>
          {ended.length > 0 ? (
            <div className={cn(CARD, "py-2")}>
              <h3 className="py-2 text-label-lg text-fg-secondary">
                Why orders were not completed
              </h3>
              <ul>
                {ended.map((one) => (
                  <li
                    key={`${one.status} ${one.cancelled_by} ${one.reason}`}
                    className="flex justify-between gap-4 border-t border-line py-3 text-body-md"
                  >
                    <span className="min-w-0 wrap-anywhere">
                      {endedText(one)}
                    </span>
                    <span className="font-semibold tabular-nums">
                      {one.orders}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}

type StatProps = { label: string; value: string | number; note: string };

export function Stat({ label, value, note }: StatProps) {
  return (
    <div className={cn(CARD, "flex min-w-0 flex-col gap-1")}>
      <dt className="text-label-lg text-fg-secondary">{label}</dt>
      <dd className="text-heading-xl wrap-anywhere">{value}</dd>
      <dd className="text-body-sm text-fg-secondary">{note}</dd>
    </div>
  );
}
