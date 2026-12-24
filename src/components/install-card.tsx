"use client";

import { Share, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dismissInstall, install, useInstall } from "@/lib/install";

type InstallCardProps = {
  /** What the person gets from it here. */
  why: string;
  /** Stays after "Not now", so there is one place to find it again. */
  isPermanent?: boolean;
};

/** Offers to put Ezyo on the home screen. Shows nothing when it is there, or cannot be. */
export function InstallCard({ why, isPermanent = false }: InstallCardProps) {
  const { way, isDismissed } = useInstall();
  if (!way || (isDismissed && !isPermanent)) return null;

  return (
    <section className="flex flex-col gap-4 rounded-lg border border-line bg-surface-1 p-4 light:rounded-xl light:bg-app">
      <div className="flex gap-3">
        <Smartphone aria-hidden className="size-6 shrink-0 text-fg-brand" />
        <div className="flex flex-col gap-1">
          <h2 className="text-heading-sm">Add Ezyo to your home screen</h2>
          <p className="text-body-md text-fg-secondary">{why}</p>
        </div>
      </div>
      {way === "steps" ? <InstallSteps /> : null}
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
    </section>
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
      <li>Open Ezyo from the home screen, and log in once more.</li>
    </ol>
  );
}
