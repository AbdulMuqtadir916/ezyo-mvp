"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { LoadFailed, LoadingRows } from "@/app/shop/shop-gate";
import { useToast } from "@/components/toast";
import { CARD } from "@/components/card";
import { ListPage } from "@/components/list-page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  loadAppSettings,
  saveAppSettings,
  settingProblem,
  SETTINGS,
  switchOf,
  type SettingKey,
  type Settings,
} from "@/lib/admin/settings";
import type { PartnerState } from "@/lib/riders/partner";
import { useChange } from "@/lib/use-change";
import { useLoad } from "@/lib/use-load";
import { useVisit } from "@/lib/use-visit";
import { cn } from "@/lib/utils";

export function AppSettings() {
  const visit = useVisit();
  const saved = useLoad(`settings ${visit}`, loadAppSettings);

  let content: ReactNode;
  if (saved.status === "loading") content = <LoadingRows />;
  else if (saved.status === "error") {
    content = (
      <LoadFailed title="We could not load the settings" retry={saved.reload} />
    );
  } else {
    const { settings, partners } = saved.data;
    content = (
      <Form
        key={visit}
        start={settings}
        partners={partners}
        onSaved={saved.reload}
      />
    );
  }

  return (
    <ListPage title="Settings" backHref="/admin/manage">
      {content}
    </ListPage>
  );
}

type FormProps = {
  start: Settings;
  partners: PartnerState[];
  onSaved: () => void;
};

const FOR_RIDERS: SettingKey = "rider_search_timeout_min";

function Form({ start, partners, onSaved }: FormProps) {
  const showToast = useToast();
  const { running, failure, run } = useChange();
  const [settings, setSettings] = useState(start);
  const [isChecked, setChecked] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    setChecked(true);
    if (SETTINGS.some(({ key, kind }) => settingProblem(kind, settings[key]))) {
      return;
    }
    void run("save", async () => {
      await saveAppSettings(settings, start);
      showToast("Saved");
      onSaved();
    });
  }

  const change = (key: string, value: string) =>
    setSettings({ ...settings, [key]: value });
  const fields = (isFor: (key: SettingKey) => boolean) =>
    SETTINGS.filter(({ key }) => isFor(key)).map(({ key, label, kind }) => (
      <Input
        key={key}
        label={label}
        name={key}
        inputMode={kind === "minutes" ? "numeric" : undefined}
        autoComplete="off"
        autoCapitalize={kind === "upi" ? "none" : undefined}
        value={settings[key]}
        onChange={(event) => change(key, event.target.value)}
        error={isChecked ? settingProblem(kind, settings[key]) : undefined}
      />
    ));

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4 p-4">
      <div className={cn(CARD, "flex flex-col gap-6")}>
        <p className="text-body-md text-fg-secondary">
          New times count for new orders. Orders that are waiting already keep
          theirs.
        </p>
        {fields((key) => key !== FOR_RIDERS)}
      </div>
      <section
        aria-label="Delivery partners"
        className={cn(CARD, "flex flex-col gap-6")}
      >
        <div>
          <h2 className="text-heading-md">Delivery partners</h2>
          <p className="text-body-md text-fg-secondary">
            Their riders bring orders that customers pay by UPI. A shop can book
            them once you switch riders on for it too, under Shops.
          </p>
        </div>
        {partners.map((partner) => {
          const key = switchOf(partner);
          const isOn = settings[key] === "on";
          return (
            <Switch
              key={key}
              label={partner.name}
              hint={describePartner(partner)}
              checked={isOn}
              // One without a login can only be switched off.
              disabled={!partner.is_set_up && !isOn}
              onChange={(event) =>
                change(key, event.target.checked ? "on" : "off")
              }
            />
          );
        })}
        {fields((key) => key === FOR_RIDERS)}
      </section>
      <div className="flex flex-col gap-3">
        {failure ? (
          <p role="alert" className="text-body-md text-error">
            {failure}
          </p>
        ) : null}
        <Button type="submit" size="xl" loading={running !== undefined}>
          Save
        </Button>
      </div>
    </form>
  );
}

const describePartner = (partner: PartnerState) =>
  [
    partner.paid_by === "shop"
      ? "The shop pays the rider in cash at the pick-up."
      : "The customer pays the rider at the door.",
    !partner.is_set_up
      ? "Not set up yet: the login details are missing on the server."
      : partner.is_practice
        ? "Practice only: no rider will come."
        : "",
  ]
    .join(" ")
    .trim();
