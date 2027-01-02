import Link from "next/link";
import { cn } from "@/lib/utils";

const PARTS = [
  { id: "categories", href: "/admin/catalogue", label: "Shop categories" },
  { id: "items", href: "/admin/catalogue/items", label: "Items" },
  { id: "fields", href: "/admin/catalogue/fields", label: "Fields" },
] as const;

/** Between the parts of the Catalogue tab. It looks like a group of chips. */
export function CatalogueNav({
  current,
}: {
  current: (typeof PARTS)[number]["id"];
}) {
  return (
    <nav aria-label="Catalogue" className="flex gap-2 px-4 pt-4 pb-2">
      {PARTS.map(({ id, href, label }) => (
        <Link
          key={id}
          href={href}
          aria-current={id === current ? "page" : undefined}
          className={cn(
            "flex min-h-11 items-center rounded-sm border border-line-strong bg-app px-4 text-label-md text-fg-secondary outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40",
            id === current &&
              "border-primary-500 bg-primary-500 font-bold text-on-primary",
          )}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
