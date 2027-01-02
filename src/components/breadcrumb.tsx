import { ChevronRight } from "lucide-react";
import Link from "next/link";

type BreadcrumbProps = {
  /** What the level above all categories is called. */
  top: string;
  /** The categories from the top down to this one. */
  path: { id: string; name: string }[];
  href: (id: string | null) => string;
};

/** The way back up, for a level inside a category. */
export function Breadcrumb({ top, path, href }: BreadcrumbProps) {
  if (path.length === 0) return null;
  const above = [{ id: null, name: top }, ...path.slice(0, -1)];

  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex flex-wrap items-center text-label-md">
        {above.map(({ id, name }) => (
          <li key={id} className="flex items-center text-fg-secondary">
            <Link href={href(id)} className="flex h-11 items-center">
              {name}
            </Link>
            <ChevronRight aria-hidden className="mx-1 size-4 shrink-0" />
          </li>
        ))}
        <li aria-current="page">{path.at(-1)?.name}</li>
      </ol>
    </nav>
  );
}
