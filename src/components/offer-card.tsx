import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type OfferCardProps = {
  icon: LucideIcon;
  title: string;
  text: string;
  children?: ReactNode;
};

/** Something Ezyo offers on a page, such as alerts, and why. */
export function OfferCard({
  icon: Icon,
  title,
  text,
  children,
}: OfferCardProps) {
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-line bg-surface-1 p-4 light:rounded-xl light:bg-app">
      <div className="flex gap-3">
        <Icon aria-hidden className="size-6 shrink-0 text-fg-brand" />
        <div className="flex flex-col gap-1">
          <h2 className="text-heading-sm">{title}</h2>
          <p className="text-body-md text-fg-secondary">{text}</p>
        </div>
      </div>
      {children}
    </section>
  );
}
