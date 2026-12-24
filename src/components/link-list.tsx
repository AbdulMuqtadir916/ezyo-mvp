import { ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";

export type ScreenLink = {
  href: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
};

/** The way to other screens, one below the other. */
export function LinkList({ links }: { links: ScreenLink[] }) {
  return (
    <ul className="flex flex-col gap-3 p-4">
      {links.map((link) => (
        <li key={link.href}>
          <LinkCard {...link} />
        </li>
      ))}
    </ul>
  );
}

export function LinkCard({ href, title, subtitle, icon: Icon }: ScreenLink) {
  return (
    <Link
      href={href}
      className="flex min-h-20 items-center gap-3 rounded-lg border border-line bg-surface-1 p-4 outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
    >
      <Icon aria-hidden className="size-6 shrink-0" />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-heading-sm text-balance">{title}</span>
        <span className="text-body-md text-fg-secondary">{subtitle}</span>
      </span>
      <ChevronRight aria-hidden className="size-6 shrink-0" />
    </Link>
  );
}
