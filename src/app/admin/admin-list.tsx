"use client";

import { ChevronRight, Plus, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { LoadFailed, LoadingRows } from "@/app/shop/shop-gate";
import { EmptyState } from "@/components/empty-state";
import { CARD, CARD_LINK } from "@/components/card";
import { WidePage } from "@/components/list-page";
import { Button } from "@/components/ui/button";
import type { Loaded } from "@/lib/use-load";
import { cn } from "@/lib/utils";

type AdminListProps<T> = {
  title: string;
  backHref: string;
  backToLast?: boolean;
  /** What the list has, such as "shops". */
  things: string;
  icon: LucideIcon;
  loaded: Loaded<T[]>;
  addLabel: string;
  onAdd: () => void;
  onOpen: (item: T) => void;
  row: (item: T) => {
    title: string;
    text?: ReactNode;
    /** At the start of the card. */
    picture?: ReactNode;
  };
  /** Above the list, once there is something in it. */
  top?: ReactNode;
};

/** A list where every row can be opened, with a button to add one. */
export function AdminList<T extends { id: string }>({
  title,
  backHref,
  backToLast,
  things,
  icon,
  loaded,
  addLabel,
  onAdd,
  onOpen,
  row,
  top,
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
      <>
        {top}
        <ul className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
          {loaded.data.map((item) => {
            const { title: name, text, picture } = row(item);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onOpen(item)}
                  className={cn(
                    CARD,
                    CARD_LINK,
                    "flex h-full min-h-16 w-full items-center gap-3 text-left",
                  )}
                >
                  {picture}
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
      </>
    );
  }

  return (
    <WidePage
      title={title}
      backHref={backHref}
      backToLast={backToLast}
      trailing={
        loaded.data ? (
          <Button size="md" onClick={onAdd}>
            <Plus aria-hidden />
            {addLabel}
          </Button>
        ) : null
      }
    >
      {content}
    </WidePage>
  );
}
