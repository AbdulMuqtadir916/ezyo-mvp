import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  action?: ReactNode;
};

export function EmptyState({
  icon: Icon,
  title,
  subtitle,
  action,
}: EmptyStateProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-10 px-4 py-10 text-center">
      <Icon aria-hidden strokeWidth={1.25} className="size-20" />
      <div className="flex flex-col gap-2">
        <h2 className="text-heading-md">{title}</h2>
        <p className="text-body-md text-fg-secondary">{subtitle}</p>
      </div>
      {action}
    </div>
  );
}
