import { useId, type ComponentProps } from "react";
import { cn } from "@/lib/utils";

type SwitchProps = Omit<ComponentProps<"input">, "type" | "role"> & {
  label: string;
  hint?: string;
  /** Takes the place of the hint. */
  error?: string;
};

/** An on/off setting: the label on the left, the switch on the right. */
export function Switch({
  label,
  hint,
  error,
  className,
  ...props
}: SwitchProps) {
  const textId = useId();

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <label className="relative flex min-h-11 items-center justify-between gap-3 text-label-lg wrap-anywhere">
        {label}
        <input
          type="checkbox"
          role="switch"
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? textId : undefined}
          className="peer sr-only"
          {...props}
        />
        <span
          aria-hidden
          className="relative h-7 w-12 shrink-0 rounded-full border border-line-strong bg-surface-2 transition-colors peer-checked:border-primary-500 peer-checked:bg-primary-500 peer-focus-visible:ring-2 peer-focus-visible:ring-primary-500/40 peer-disabled:opacity-40 after:absolute after:top-0.75 after:left-0.75 after:size-5 after:rounded-full after:bg-fg after:transition-transform peer-checked:after:translate-x-5 peer-checked:after:bg-on-primary"
        />
      </label>
      {error ? (
        <p id={textId} role="alert" className="text-label-sm text-error">
          {error}
        </p>
      ) : hint ? (
        <p id={textId} className="text-body-sm text-fg-secondary">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
