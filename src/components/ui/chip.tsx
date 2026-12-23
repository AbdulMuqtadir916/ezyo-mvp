import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type ChipProps = Omit<ComponentProps<"input">, "type"> & {
  /** Radio picks one of a group, checkbox any number. */
  type: "radio" | "checkbox";
  children: ReactNode;
};

export function Chip({ className, children, ...props }: ChipProps) {
  return (
    <label
      className={cn(
        "relative inline-flex min-h-9.5 max-w-full items-center rounded-sm border border-line-strong bg-surface-2 px-4 py-2 text-label-md wrap-anywhere text-fg-secondary transition-colors has-checked:border-primary-500 has-checked:bg-primary-500 has-checked:font-bold has-checked:text-on-primary has-focus-visible:ring-2 has-focus-visible:ring-primary-500/40 has-disabled:opacity-40",
        className,
      )}
    >
      <input className="sr-only" {...props} />
      {children}
    </label>
  );
}

type ChipGroupProps = { label: string; error?: string; children: ReactNode };

export function ChipGroup({ label, error, children }: ChipGroupProps) {
  const errorId = useId();

  return (
    <fieldset aria-describedby={error ? errorId : undefined}>
      <legend className="mb-2 text-label-md text-fg-secondary">{label}</legend>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
      {error ? (
        <p id={errorId} role="alert" className="mt-2 text-label-sm text-error">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
