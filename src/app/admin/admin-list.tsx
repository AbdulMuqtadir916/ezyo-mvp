"use client";

import { ChevronRight, Plus, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { LoadFailed, LoadingRows } from "@/app/shop/shop-gate";
import { EmptyState } from "@/components/empty-state";
import { TopBar } from "@/components/top-bar";
import { Button } from "@/components/ui/button";
import type { Loaded } from "@/lib/use-load";

type AdminListProps<T> = {
  title: string;
  /** What the list has, such as "shops". */
  things: string;
  icon: LucideIcon;
  loaded: Loaded<T[]>;
  addLabel: string;
  onAdd: () => void;
  onOpen: (item: T) => void;
  row: (item: T) => { title: string; text?: ReactNode };
};

/** A list where every row can be opened, with a button to add one. */
export function AdminList<T extends { id: string }>({
  title,
  things,
  icon,
  loaded,
  addLabel,
  onAdd,
  onOpen,
  row,
}: AdminListProps<T>) {
  let content: ReactNode;
  if (loaded.status === "loading") {
    content = <LoadingRows />;
  } else if (loaded.status === "error") {
    content = (
      <LoadFailed
        title={`We could not load the ${things}`}
        retry={loaded.reload}
      />
    );
  } else if (loaded.data.length === 0) {
    content = (
      <EmptyState
        icon={icon}
        title={`No ${things} yet`}
        subtitle="Add the first one with the button at the top."
      />
    );
  } else {
    content = (
      <ul className="grid gap-3 p-4 md:grid-cols-2">
        {loaded.data.map((item) => {
          const { title: name, text } = row(item);
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onOpen(item)}
                className="flex h-full min-h-16 w-full items-center gap-3 rounded-lg border border-line bg-surface-1 p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
              >
                <span className="flex min-w-0 flex-1 flex-col gap-1 wrap-anywhere">
                  <span className="text-heading-sm">{name}</span>
                  {text ? (
                    <span className="text-body-md text-fg-secondary">
                      {text}
                    </span>
                  ) : null}
                </span>
                <ChevronRight aria-hidden className="size-6 shrink-0" />
              </button>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <>
      <TopBar
        title={title}
        backHref="/admin"
        trailing={
          loaded.data ? (
            <Button size="md" onClick={onAdd}>
              <Plus aria-hidden />
              {addLabel}
            </Button>
          ) : null
        }
      />
      <main className="flex flex-1 flex-col">{content}</main>
    </>
  );
}
