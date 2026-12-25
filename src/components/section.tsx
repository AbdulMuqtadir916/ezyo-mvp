import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

type SectionProps = {
  title: string;
  /** The way to all of it, beside the title. */
  more?: { href: string; label: string };
  children: ReactNode;
};

/** A few cards under a title, on a page that has several of these. */
export function Section({ title, more, children }: SectionProps) {
  return (
    <section className="flex min-w-0 flex-col gap-2">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2 className="text-heading-lg">{title}</h2>
        {more ? (
          <Link
            href={more.href}
            className="-mr-1 flex min-h-11 items-center gap-1 rounded-md px-1 text-label-lg whitespace-nowrap text-fg-brand outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
          >
            {more.label}
            <ChevronRight aria-hidden className="size-4" />
          </Link>
        ) : null}
      </div>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  );
}
