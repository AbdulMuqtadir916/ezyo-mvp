"use client";

import {
  Bell,
  BellOff,
  Share,
  Smartphone,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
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
        <Frame
          icon={Smartphone}
          title="Add Ezyo to your home screen"
          text={`${why} An iPhone needs Ezyo on the home screen for that.`}
        >
          <InstallSteps />
        </Frame>
      );
    case "blocked":
      return (
        <Frame
          icon={BellOff}
          title="Alerts are blocked"
          text="Allow notifications for Ezyo in the settings of your phone or browser, then come back."
        />
      );
    case "ask":
      return (
        <Frame icon={Bell} title="Turn on alerts" text={why}>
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
        </Frame>
      );
    default:
      return null;
  }
}

type FrameProps = {
  icon: LucideIcon;
  title: string;
  text: string;
  children?: ReactNode;
};

function Frame({ icon: Icon, title, text, children }: FrameProps) {
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-line bg-surface-1 p-4 light:rounded-xl light:bg-app">
      <div className="flex gap-3">
        <Icon aria-hidden className="size-6 shrink-0 text-fg-brand" />
        <div className="flex flex-col gap-1">
          <h2 className="text-heading-sm">{title}</h2>
          <p className="text-body-md text-fg-secondary">{text}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

/** An iPhone has no button for it that a website can use. */
function InstallSteps() {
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
