"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { LoadFailed, LoadingRows } from "@/app/shop/shop-gate";
import { useToast } from "@/components/toast";
import { CARD } from "@/components/card";
import { ListPage } from "@/components/list-page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  loadAppSettings,
  saveAppSettings,
  settingProblem,
  SETTINGS,
  type Settings,
} from "@/lib/admin/settings";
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
    content = <Form key={visit} start={saved.data} onSaved={saved.reload} />;
  }

  return (
    <ListPage title="Settings" backHref="/admin/manage">
      {content}
    </ListPage>
  );
}

function Form({ start, onSaved }: { start: Settings; onSaved: () => void }) {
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

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4 p-4">
      <div className={cn(CARD, "flex flex-col gap-6")}>
        <p className="text-body-md text-fg-secondary">
          New times count for new orders. Orders that are waiting already keep
          theirs.
        </p>
        {SETTINGS.map(({ key, label, kind }) => (
          <Input
            key={key}
            label={label}
            name={key}
            inputMode={kind === "minutes" ? "numeric" : undefined}
            autoComplete="off"
            autoCapitalize={kind === "upi" ? "none" : undefined}
            value={settings[key]}
            onChange={(event) =>
              setSettings({ ...settings, [key]: event.target.value })
            }
            error={isChecked ? settingProblem(kind, settings[key]) : undefined}
          />
        ))}
      </div>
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
