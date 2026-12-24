"use client";

import { Plus, X } from "lucide-react";
import { useEffect, useId, useRef, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  DAYS,
  type Hours,
  type Period,
  type SettingsErrors,
} from "@/lib/shop/delivery-settings";

const WHOLE_DAY: Period = ["09:00", "21:00"];

type OpeningHoursProps = {
  hours: Hours;
  errors: SettingsErrors;
  onChange: (hours: Hours) => void;
};

export function OpeningHours({ hours, errors, onChange }: OpeningHoursProps) {
  return (
    <div className="flex flex-col divide-y divide-line">
      {DAYS.map(({ day, name }, index) => (
        <DayRow
          key={day}
          name={name}
          periods={hours[day]}
          error={errors[day]}
          onChange={(periods) => onChange({ ...hours, [day]: periods })}
          onCopy={
            index === 0
              ? () =>
                  onChange(
                    Object.fromEntries(
                      DAYS.map((one) => [one.day, hours[day]]),
                    ) as Hours,
                  )
              : undefined
          }
        />
      ))}
    </div>
  );
}

type DayRowProps = {
  name: string;
  periods: Period[];
  error?: string;
  onChange: (periods: Period[]) => void;
  /** Gives every day the hours of this one. */
  onCopy?: () => void;
};

function DayRow({ name, periods, error, onChange, onCopy }: DayRowProps) {
  const errorId = useId();
  const isOpen = periods.length > 0;
  const breakButton = useRef<HTMLButtonElement>(null);
  const secondPart = useRef<HTMLInputElement>(null);
  const isFocusLost = useRef(false);

  // Adding or removing a break takes away the button that was used.
  useEffect(() => {
    if (!isFocusLost.current) return;
    isFocusLost.current = false;
    (secondPart.current ?? breakButton.current)?.focus();
  }, [periods.length]);

  function changeParts(parts: Period[]) {
    isFocusLost.current = true;
    onChange(parts);
  }

  function setTime(index: number, side: 0 | 1, time: string) {
    onChange(
      periods.map(([opens, closes], at) =>
        at !== index
          ? [opens, closes]
          : side === 0
            ? [time, closes]
            : [opens, time],
      ),
    );
  }

  return (
    <div className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
      <Switch
        label={isOpen ? name : `${name}, closed`}
        checked={isOpen}
        onChange={(event) => onChange(event.target.checked ? [WHOLE_DAY] : [])}
      />
      {periods.map(([opens, closes], index) => {
        const which = periods.length > 1 ? `, part ${index + 1}` : "";
        const isWrong = Boolean(error) && (!opens || opens === closes);
        return (
          <div key={index} className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <TimeField
                field={index === 1 ? secondPart : undefined}
                label={`${name} opens${which}`}
                value={opens}
                isWrong={isWrong}
                errorId={errorId}
                onChange={(time) => setTime(index, 0, time)}
              />
              <span aria-hidden className="text-body-md text-fg-secondary">
                to
              </span>
              <TimeField
                label={`${name} closes${which}`}
                value={closes}
                isWrong={Boolean(error) && !closes}
                errorId={errorId}
                onChange={(time) => setTime(index, 1, time)}
              />
              {periods.length > 1 ? (
                <Button
                  variant="tertiary"
                  size="icon"
                  aria-label={`Remove part ${index + 1} of ${name}`}
                  onClick={() =>
                    changeParts(periods.filter((_, at) => at !== index))
                  }
                >
                  <X aria-hidden />
                </Button>
              ) : null}
            </div>
            {opens && closes && closes < opens ? (
              <p className="text-body-sm text-fg-secondary">
                {closes === "00:00"
                  ? "Closes at midnight."
                  : "Closes after midnight, on the next day."}
              </p>
            ) : null}
          </div>
        );
      })}
      {error ? (
        <p id={errorId} role="alert" className="text-label-sm text-error">
          {error}
        </p>
      ) : null}
      {isOpen && (periods.length === 1 || onCopy) ? (
        <div className="flex flex-wrap gap-x-4">
          {periods.length === 1 ? (
            <Button
              variant="tertiary"
              size="md"
              className="px-0"
              ref={breakButton}
              onClick={() => changeParts(withBreak(periods[0]!))}
            >
              <Plus aria-hidden />
              Add a break
            </Button>
          ) : null}
          {onCopy ? (
            <Button
              variant="tertiary"
              size="md"
              className="px-0"
              onClick={onCopy}
            >
              Same hours every day
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** Closed from 13:00 to 16:00, when that is inside the hours. */
function withBreak([opens, closes]: Period): Period[] {
  const isInside = opens < "13:00" && (closes > "16:00" || closes < opens);
  return isInside
    ? [
        [opens, "13:00"],
        ["16:00", closes],
      ]
    : [
        [opens, closes],
        ["", ""],
      ];
}

type TimeFieldProps = {
  field?: RefObject<HTMLInputElement | null>;
  label: string;
  value: string;
  isWrong: boolean;
  errorId: string;
  onChange: (time: string) => void;
};

function TimeField({
  field,
  label,
  value,
  isWrong,
  errorId,
  onChange,
}: TimeFieldProps) {
  return (
    <input
      ref={field}
      type="time"
      aria-label={label}
      value={value}
      aria-invalid={isWrong || undefined}
      aria-describedby={isWrong ? errorId : undefined}
      onChange={(event) => onChange(event.target.value)}
      className="h-13 min-w-0 flex-1 rounded-md border-[1.5px] border-line bg-surface-2 px-3 text-body-lg text-fg outline-none [&::-webkit-calendar-picker-indicator]:hidden focus:border-line-primary aria-invalid:border-error"
    />
  );
}
