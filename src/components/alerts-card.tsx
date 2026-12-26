"use client";

import { Bell, BellOff, Smartphone } from "lucide-react";
import { InstallSteps } from "@/components/install-card";
import { OfferCard } from "@/components/offer-card";
import { Button } from "@/components/ui/button";
import { turnOnAlerts, useAlerts } from "@/lib/alerts";
import { useChange } from "@/lib/use-change";

/** Offers to turn on push alerts, until they are on. Says why: what the person hears about. */
export function AlertsCard({ why }: { why: string }) {
  const alerts = useAlerts();
  const { running, failure, run } = useChange();

  switch (alerts) {
    case "install":
      return (
        <OfferCard
          icon={Smartphone}
          title="Add Ezyo to your home screen"
          text={`${why} An iPhone needs Ezyo on the home screen for that.`}
        >
          <InstallSteps />
        </OfferCard>
      );
    case "blocked":
      return (
        <OfferCard
          icon={BellOff}
          title="Notifications are blocked"
          text="Allow notifications for Ezyo in the settings of your phone or browser, then come back."
        />
      );
    case "ask":
      return (
        <OfferCard icon={Bell} title="Turn on notifications" text={why}>
          {failure ? (
            <p role="alert" className="text-body-md text-error">
              {failure}
            </p>
          ) : null}
          <Button
            size="md"
            className="self-start"
            loading={running !== undefined}
            onClick={() => void run("alerts", turnOnAlerts)}
          >
            Turn on
          </Button>
        </OfferCard>
      );
    default:
      return null;
  }
}
