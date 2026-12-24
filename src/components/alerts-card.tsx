"use client";

import { Bell, BellOff } from "lucide-react";
import type { ReactNode } from "react";
import { InstallCard } from "@/components/install-card";
import { Button } from "@/components/ui/button";
import { turnOnAlerts, useAlerts } from "@/lib/alerts";
import { useChange } from "@/lib/use-change";

type AlertsCardProps = {
  /** What the person hears about. */
  why: string;
  /** Shown instead when there is nothing to turn on. */
  children?: ReactNode;
};

/** Offers to turn on push alerts, until they are on. */
export function AlertsCard({ why, children }: AlertsCardProps) {
  const alerts = useAlerts();
  const { running, failure, run } = useChange();

  if (alerts === "install") {
    return (
      <InstallCard
        isPermanent
        why={`${why} An iPhone needs Ezyo on the home screen for that.`}
      />
    );
  }
  if (alerts !== "ask" && alerts !== "blocked") return children;

  const Icon = alerts === "ask" ? Bell : BellOff;
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-line bg-surface-1 p-4 light:rounded-xl light:bg-app">
      <div className="flex gap-3">
        <Icon aria-hidden className="size-6 shrink-0 text-fg-brand" />
        <div className="flex flex-col gap-1">
          <h2 className="text-heading-sm">
            {alerts === "ask" ? "Turn on alerts" : "Alerts are blocked"}
          </h2>
          <p className="text-body-md text-fg-secondary">
            {alerts === "ask"
              ? why
              : "Allow notifications for Ezyo in the settings of your phone or browser, then come back."}
          </p>
        </div>
      </div>
      {failure ? (
        <p role="alert" className="text-body-md text-error">
          {failure}
        </p>
      ) : null}
      {alerts === "ask" ? (
        <Button
          size="md"
          className="self-start"
          loading={running !== undefined}
          onClick={() => void run("alerts", turnOnAlerts)}
        >
          Turn on
        </Button>
      ) : null}
    </section>
  );
}
