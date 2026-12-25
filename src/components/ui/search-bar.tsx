import { Search } from "lucide-react";
import type { ComponentProps } from "react";

type SearchBarProps = Omit<ComponentProps<"input">, "type"> & { label: string };

export function SearchBar({ label, ...props }: SearchBarProps) {
  return (
    <label className="flex h-12 items-center gap-2 rounded-full border border-line bg-surface-2 px-4 focus-within:border-line-primary">
      <Search aria-hidden className="size-5 shrink-0 text-fg-secondary" />
      <span className="sr-only">{label}</span>
      <input
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        placeholder={label}
        className="min-w-0 flex-1 bg-transparent text-body-md text-ellipsis text-fg outline-none placeholder:text-fg-placeholder"
        {...props}
      />
    </label>
  );
}
