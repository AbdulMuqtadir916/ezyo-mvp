import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

type TopBarProps = {
  title: ReactNode;
  backHref?: string;
  /** Right side, for example the cart button. */
  trailing?: ReactNode;
};

export function TopBar({ title, backHref, trailing }: TopBarProps) {
  return (
    <header className="sticky top-0 z-10 bg-app pt-[max(0.75rem,env(safe-area-inset-top))]">
      <div className="flex h-topbar items-center gap-2 px-4">
        {backHref ? (
          <Link
            href={backHref}
            aria-label="Back"
            className="-ml-2.5 flex size-11 items-center justify-center"
          >
            <ArrowLeft aria-hidden className="size-6" />
          </Link>
        ) : null}
        <h1 className="min-w-0 flex-1 truncate text-heading-lg">{title}</h1>
        {trailing}
      </div>
    </header>
  );
}
