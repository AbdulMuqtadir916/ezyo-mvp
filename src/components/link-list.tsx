import { ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { CARD, CARD_LINK, IconCircle } from "@/components/card";
import { cn } from "@/lib/utils";

export type ScreenLink = {
  href: string;
  title: string;
  subtitle: ReactNode;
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

export function LinkCard({ href, title, subtitle, icon }: ScreenLink) {
  return (
    <Link
      href={href}
      className={cn(CARD, CARD_LINK, "flex min-h-20 items-center gap-3")}
    >
      <IconCircle icon={icon} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-heading-sm text-balance">{title}</span>
        <span className="text-body-md text-fg-secondary">{subtitle}</span>
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0" />
    </Link>
  );
}
