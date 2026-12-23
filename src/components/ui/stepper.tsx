import { Minus, Plus } from "lucide-react";
import type { ReactNode } from "react";

type StepperProps = {
  /** What is counted, for screen readers. */
  label: string;
  /** Null when there is none yet: then only the plus shows. */
  value: ReactNode | null;
  /** Left out at the smallest amount. */
  onLess?: () => void;
  /** Left out at the largest amount. */
  onMore?: () => void;
};

export function Stepper({ label, value, onLess, onMore }: StepperProps) {
  return (
    <div role="group" aria-label={label} className="flex items-center">
      {value === null ? null : (
        <>
          <RoundButton label={`Less: ${label}`} icon={Minus} onClick={onLess} />
          <span
            aria-live="polite"
            className="min-w-6 text-center text-heading-sm"
          >
            {value}
          </span>
        </>
      )}
      <RoundButton
        key="more"
        label={value === null ? `Add ${label}` : `More: ${label}`}
        icon={Plus}
        onClick={onMore}
      />
    </div>
  );
}

type RoundButtonProps = {
  label: string;
  icon: typeof Plus;
  onClick?: () => void;
};

/** 32px to look at, 44px to tap. */
export function RoundButton({ label, icon: Icon, onClick }: RoundButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      // Not disabled: that would take the focus away at the last step.
      aria-disabled={!onClick || undefined}
      onClick={onClick}
      className="group flex size-11 shrink-0 items-center justify-center outline-none aria-disabled:opacity-40"
    >
      <span className="flex size-8 items-center justify-center rounded-full bg-primary-500 text-on-primary transition-colors group-focus-visible:ring-2 group-focus-visible:ring-primary-500/40 group-active:bg-primary-600">
        <Icon aria-hidden className="size-5" />
      </span>
    </button>
  );
}
