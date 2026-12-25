import type { ReactNode } from "react";
import { BackLink } from "@/components/back-link";
import { cn } from "@/lib/utils";

type TopBarProps = {
  title: ReactNode;
  /** A line under the title. */
  subtitle?: ReactNode;
  isCentered?: boolean;
  /** For a page of text and lists, which is narrower on a wide screen. */
  isNarrow?: boolean;
  /** The page above this one, for the Back button. */
  backHref?: string;
  /** For a page that opens from many places: Back leads to the one the person came from. */
  backToLast?: boolean;
  /** Runs instead of going back, for example to close a search first. */
  onBack?: () => void;
  /** Right side, for example the cart button. */
  trailing?: ReactNode;
  /** Stays at the top with the bar. */
  children?: ReactNode;
};

export function TopBar({
  title,
  subtitle,
  isCentered = false,
  isNarrow = false,
  backHref,
  backToLast,
  onBack,
  trailing,
  children,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-10 bg-app pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 md:top-siteheader light:border-b">
      <div className={cn("mx-auto max-w-6xl", isNarrow && "max-w-2xl")}>
        <div className="flex h-topbar items-center gap-3 px-4">
          {backHref ? (
            <BackLink href={backHref} toLast={backToLast} onBack={onBack} />
          ) : null}
          <div className={cn("min-w-0 flex-1", isCentered && "text-center")}>
            <h1 className="truncate text-heading-lg">{title}</h1>
            {subtitle ? (
              <div className="text-body-sm text-fg-secondary">{subtitle}</div>
            ) : null}
          </div>
          {trailing}
          {/* As wide as the back button, so the title is in the middle. */}
          {isCentered && !trailing ? <span className="size-11" /> : null}
        </div>
        {children}
      </div>
    </header>
  );
}
