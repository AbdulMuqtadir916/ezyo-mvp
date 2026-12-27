"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type BottomBarProps = { className?: string; children: ReactNode };

/**
 * Holds the navy bar with the next step, at the bottom of a screen without tabs. It is gone
 * when there is nothing in it.
 */
export function BottomBar({ className, children }: BottomBarProps) {
  const ref = useRef<HTMLDivElement>(null);

  // How much room it takes, for the pop-up of a new order, which stays above it.
  useEffect(() => {
    const { style } = document.documentElement;
    const observer = new ResizeObserver(([{ target }]) => {
      const isAtBottom = getComputedStyle(target).position === "sticky";
      const height = isAtBottom ? target.clientHeight : 0;
      style.setProperty("--bottom-bar", `${height}px`);
    });
    if (ref.current) observer.observe(ref.current);
    return () => {
      observer.disconnect();
      style.removeProperty("--bottom-bar");
    };
  }, []);

  return (
    <div
      ref={ref}
      className={cn(
        "theme-navy pointer-events-none sticky bottom-0 z-10 mt-auto p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] *:pointer-events-auto empty:hidden",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** For a text with a button beside it. */
export const BAR = "flex items-center gap-4 rounded-xl bg-app p-4 shadow-lg";

/** For a Button with variant="navy" that is the whole bar. */
export const BAR_BUTTON =
  "h-auto w-full gap-4 rounded-xl p-4 disabled:bg-app disabled:text-fg-secondary";

/** What the bar is about, in two lines. */
export function BarText({
  title,
  note,
}: {
  title: ReactNode;
  note: ReactNode;
}) {
  return (
    <span className="flex min-w-0 flex-1 flex-col text-left">
      <span className="text-heading-sm">{title}</span>
      <span className="truncate text-body-sm font-normal text-fg-secondary">
        {note}
      </span>
    </span>
  );
}
