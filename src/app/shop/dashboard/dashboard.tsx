"use client";

import type { ReactNode } from "react";
import { TopBar } from "@/components/top-bar";
import { formatPaise } from "@/lib/money";
import {
  endedText,
  formatSeconds,
  loadNumbers,
  type Numbers,
} from "@/lib/shop/numbers";
import { useOrderChanges } from "@/lib/shop/order-changes";
import { useLoad } from "@/lib/use-load";
import { LoadFailed, LoadingRows, ShopGate } from "../shop-gate";

export function Dashboard() {
  return (
    <ShopGate title="Dashboard" backHref="/shop/more" needs="owner">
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
      <div className="flex flex-col gap-8 p-4">
        <Period title="Today" numbers={today} empty="No orders yet today." />
        <Period
          title="This week"
          note="From Monday"
          numbers={week}
          empty="No orders yet this week."
        />
        <p className="text-body-sm text-fg-secondary">
          An order counts for the day it was placed. The value includes the
          delivery fee.
        </p>
      </div>
    );
  }

  return (
    <>
      <TopBar title="Dashboard" backHref="/shop/more" />
      <main className="flex flex-1 flex-col">{content}</main>
    </>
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
  const notDelivered = ended.reduce((sum, one) => sum + one.orders, 0);
  const open = orders - delivered - notDelivered;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-heading-md">{title}</h2>
        {note ? <p className="text-body-sm text-fg-secondary">{note}</p> : null}
      </div>
      {orders === 0 ? (
        <p className="rounded-lg border border-line bg-surface-1 p-4 text-body-md text-fg-secondary">
          {empty}
        </p>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3">
            <Stat label="Orders" value={orders} note={`${open} still open`} />
            <Stat
              label="Delivered value"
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
              label="Not delivered"
              value={notDelivered}
              note="Rejected or cancelled"
            />
          </dl>
          {ended.length > 0 ? (
            <div className="rounded-lg border border-line bg-surface-1 px-4 py-2">
              <h3 className="py-2 text-label-lg text-fg-secondary">
                Why orders were not delivered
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
    <div className="flex min-w-0 flex-col gap-1 rounded-lg border border-line bg-surface-1 p-4">
      <dt className="text-label-lg text-fg-secondary">{label}</dt>
      <dd className="text-heading-xl wrap-anywhere">{value}</dd>
      <dd className="text-body-sm text-fg-secondary">{note}</dd>
    </div>
  );
}
