"use client";

import { Package } from "lucide-react";
import Image from "next/image";
import { useState, type RefObject } from "react";
import { photoUrl } from "@/lib/shop/photos";
import { cn } from "@/lib/utils";

type PhotosProps = {
  /** What is in the photos. */
  name: string;
  paths: string[];
  /** For showPhoto(). */
  row: RefObject<HTMLUListElement | null>;
};

/** Every photo of a product: a row to swipe on a phone, with small ones to tap on a wider screen. */
export function Photos({ name, paths, row }: PhotosProps) {
  const [current, setCurrent] = useState(0);

  if (paths.length === 0) {
    return (
      <div className="m-4 mb-0 flex h-44 items-center justify-center rounded-xl bg-surface-2 md:mb-4 md:h-72">
        <Package aria-hidden strokeWidth={1.25} className="size-16" />
      </div>
    );
  }

  const hasMore = paths.length > 1;
  return (
    <div className="flex min-w-0 flex-col gap-4 pt-4 md:p-4 lg:flex-row-reverse">
      <ul
        ref={row}
        aria-label="Photos"
        onScroll={({ currentTarget: { children, scrollLeft } }) => {
          if (hasMore) setCurrent(Math.round(scrollLeft / pitch(children)));
        }}
        className="flex min-w-0 snap-x snap-mandatory scroll-px-4 gap-2.5 overflow-x-auto scroll-smooth px-4 [scrollbar-width:none] motion-reduce:scroll-auto md:scroll-px-0 md:rounded-xl md:px-0 lg:flex-1"
      >
        {paths.map((path, index) => (
          <li
            key={path}
            className={cn(
              "relative aspect-square shrink-0 snap-start overflow-hidden rounded-xl bg-surface-2 md:basis-full",
              // A bit of the next one shows that there is more.
              hasMore ? "basis-[86%]" : "basis-full",
            )}
          >
            <Image
              src={photoUrl(path)}
              alt={`${name}, photo ${index + 1} of ${paths.length}`}
              fill
              unoptimized
              loading={index === 0 ? "eager" : "lazy"}
              className="object-contain"
            />
            {hasMore ? (
              <span
                aria-hidden
                className="absolute right-3 bottom-3 rounded-full bg-app px-2.5 py-0.5 text-label-sm md:hidden"
              >
                {index + 1} / {paths.length}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      {hasMore ? (
        <div className="relative max-md:hidden lg:w-16">
          <ul className="-m-1 flex flex-wrap gap-3 p-1 lg:absolute lg:inset-0 lg:flex-col lg:flex-nowrap lg:overflow-y-auto">
            {paths.map((path, index) => (
              <li
                key={path}
                className={cn(
                  "size-14 shrink-0 rounded-md",
                  index === current &&
                    "ring-2 ring-fg ring-offset-2 ring-offset-app",
                )}
              >
                <button
                  type="button"
                  aria-label={`Show photo ${index + 1}`}
                  aria-current={index === current || undefined}
                  onClick={() => showPhoto(row.current, index)}
                  className="size-full overflow-hidden rounded-md bg-surface-2 outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
                >
                  <Image
                    src={photoUrl(path)}
                    alt=""
                    width={56}
                    height={56}
                    unoptimized
                    className="size-full object-cover"
                  />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

/** From the start of one photo to the start of the next. */
function pitch([first, second]: HTMLCollection) {
  return (second as HTMLElement).offsetLeft - (first as HTMLElement).offsetLeft;
}

export function showPhoto(row: HTMLUListElement | null, index: number) {
  if (row && row.children.length > 1) {
    row.scrollTo({ left: index * pitch(row.children) });
  }
}
