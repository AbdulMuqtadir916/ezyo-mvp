import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Give it the size and radius of the thing it stands in for. */
export function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      aria-hidden
      className={cn(
        "rounded-lg bg-surface-1 light:bg-surface-2 bg-linear-to-r from-transparent via-surface-1 to-transparent bg-[length:200%_100%] motion-safe:animate-shimmer",
        className,
      )}
      {...props}
    />
  );
}
