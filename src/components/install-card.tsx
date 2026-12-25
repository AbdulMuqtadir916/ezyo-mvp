"use client";

import { Share, Smartphone } from "lucide-react";
import { OfferCard } from "@/components/offer-card";
import { Button } from "@/components/ui/button";
import { useAlerts } from "@/lib/alerts";
import { dismissInstall, install, useInstall } from "@/lib/install";

type InstallCardProps = {
  /** What the person gets from it here. */
  why: string;
  /** Stays after "Not now", so there is one place to find it again. */
  isPermanent?: boolean;
  /** The page has an AlertsCard too, which shows an iPhone the same steps. */
  hasAlertsCard?: boolean;
};

/** Offers to put Ezyo on the home screen. Shows nothing when it is there, or cannot be. */
export function InstallCard({
  why,
  isPermanent = false,
  hasAlertsCard = false,
}: InstallCardProps) {
  const { way, isDismissed } = useInstall();
  const alerts = useAlerts();
  if (!way || (isDismissed && !isPermanent)) return null;
  if (hasAlertsCard && alerts === "install") return null;

  return (
    <OfferCard
      icon={Smartphone}
      title="Add Ezyo to your home screen"
      text={why}
    >
      {way === "steps" ? <InstallSteps /> : null}
      {way === "button" || !isPermanent ? (
        <div className="flex gap-3">
          {way === "button" ? (
            <Button size="md" onClick={() => void install()}>
              Add
            </Button>
          ) : null}
          {isPermanent ? null : (
            <Button
              size="md"
              variant={way === "button" ? "tertiary" : "secondary"}
              onClick={dismissInstall}
            >
              Not now
            </Button>
          )}
        </div>
      ) : null}
    </OfferCard>
  );
}

/** An iPhone has no button for it that a website can use. */
export function InstallSteps() {
  return (
    <ol className="flex list-decimal flex-col gap-2 pl-5 text-body-md">
      <li>
        Tap Share <Share aria-hidden className="inline size-4 align-[-2px]" />{" "}
        in your browser. It can be behind the ••• button.
      </li>
      <li>Choose “Add to Home Screen”, then “Add”.</li>
      <li>Open Ezyo from the home screen, and sign in once more.</li>
    </ol>
  );
}
