import { useId, type ComponentProps } from "react";
import { COUNTRY_CODES, joinPhone, splitPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";

type PhoneInputProps = Omit<
  ComponentProps<"input">,
  "value" | "onChange" | "type"
> & {
  label: string;
  /** With the country code in front, such as +919876543210. */
  value: string;
  onChange: (phone: string) => void;
  error?: string;
};

/** The country code and the number, in one field with two parts. */
export function PhoneInput({
  label,
  value,
  onChange,
  error,
  id,
  ...props
}: PhoneInputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const { code, number } = splitPhone(value);

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className="text-label-md text-fg-secondary">
        {label}
      </label>
      <div
        className={cn(
          "flex h-13 overflow-hidden rounded-md border-[1.5px] border-line bg-surface-2 focus-within:border-line-primary",
          error && "border-error",
        )}
      >
        <select
          aria-label="Country code"
          value={code}
          disabled={props.disabled}
          onChange={(event) =>
            onChange(event.target.value + number.replace("+", ""))
          }
          className="shrink-0 cursor-pointer border-r border-line bg-transparent pr-1 pl-3 text-body-lg text-fg outline-none"
        >
          {code ? null : <option value="">Other</option>}
          {COUNTRY_CODES.map((one) => (
            <option key={one.code} value={one.code}>
              {one.country} {one.code}
            </option>
          ))}
        </select>
        <input
          id={inputId}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          placeholder="98765 43210"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          value={number}
          onChange={(event) => onChange(joinPhone(code, event.target.value))}
          className="min-w-0 flex-1 bg-transparent px-3 text-body-lg text-fg outline-none placeholder:text-fg-placeholder"
          {...props}
        />
      </div>
      {error ? (
        <p id={errorId} role="alert" className="text-label-sm text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
