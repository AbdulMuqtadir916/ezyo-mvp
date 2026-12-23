import { useId, type ComponentProps } from "react";
import { cn } from "@/lib/utils";

type InputProps = ComponentProps<"input"> & {
  label: string;
  error?: string;
};

export function Input({ label, error, id, className, ...props }: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className="text-label-md text-fg-secondary">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={cn(
          "h-13 w-full rounded-md border-[1.5px] border-line bg-surface-2 px-4 text-body-lg text-fg outline-none placeholder:text-fg-placeholder focus:border-line-primary disabled:text-fg-disabled aria-invalid:border-error",
          className,
        )}
        {...props}
      />
      {error ? (
        <p id={errorId} role="alert" className="text-label-sm text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
