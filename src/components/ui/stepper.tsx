import { Minus, Plus, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type StepperProps = {
  /** What is counted, for screen readers. */
  label: string;
  /** Null when there is none yet: then only the plus shows. */
  value: ReactNode | null;
  /** Left out at the smallest amount. */
  onLess?: () => void;
  /** Left out at the largest amount. */
  onMore?: () => void;
  /** Less takes it out of the cart. */
  isLast?: boolean;
  /** "green" stands out on a picture, "grey" is for a list. */
  tone?: "green" | "grey";
};

export function Stepper({
  label,
  value,
  onLess,
  onMore,
  isLast = false,
  tone = "green",
}: StepperProps) {
  if (value === null) {
    return <RoundButton label={`Add ${label}`} icon={Plus} onClick={onMore} />;
  }
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "flex h-10 shrink-0 items-center rounded-full",
        tone === "green"
          ? "bg-primary-500 text-on-primary"
          : "rounded-md bg-surface-2",
      )}
    >
      <StepButton
        label={isLast ? `Remove ${label}` : `Less: ${label}`}
        icon={isLast ? Trash2 : Minus}
        onClick={onLess}
        className={isLast ? "text-error" : undefined}
      />
      <span aria-live="polite" className="min-w-6 text-center text-heading-sm">
        {value}
      </span>
      <StepButton label={`More: ${label}`} icon={Plus} onClick={onMore} />
    </div>
  );
}

function StepButton({
  label,
  icon: Icon,
  onClick,
  className,
}: RoundButtonProps & { className?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      // Not disabled: that would take the focus away at the last step.
      aria-disabled={!onClick || undefined}
      onClick={onClick}
      className={cn(
        "flex size-11 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 aria-disabled:opacity-40",
        className,
      )}
    >
      <Icon aria-hidden className="size-5" />
    </button>
  );
}

type RoundButtonProps = {
  label: string;
  icon: typeof Plus;
  onClick?: () => void;
};

/** 40px to look at, 44px to tap. */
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
      <span className="flex size-10 items-center justify-center rounded-full bg-primary-500 text-on-primary transition-colors group-focus-visible:ring-2 group-focus-visible:ring-primary-500/40 group-active:bg-primary-600">
        <Icon aria-hidden className="size-5" />
      </span>
    </button>
  );
}
