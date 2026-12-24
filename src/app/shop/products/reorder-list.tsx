"use client";

import { GripVertical } from "lucide-react";
import {
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { ListPage } from "@/components/list-page";
import { Button } from "@/components/ui/button";
import type { Item } from "@/lib/shop/catalogue";
import { useChange } from "@/lib/use-change";
import { cn } from "@/lib/utils";

/** Closer than this to the top or bottom of the screen, the page scrolls along. */
const EDGE = 120;
/** From 768px there is a second bar at the top, so many pixels high. */
const SITE_HEADER = 64;
/** For every pixel closer to the edge, in pixels per millisecond. */
const SCROLL_SPEED = 0.005;

type ReorderLevelProps = {
  title: string;
  items: Item[];
  /** Gets the ids from top to bottom. It throws what the seller should read. */
  onSave: (order: string[]) => Promise<void>;
  onCancel: () => void;
};

/** The screen of a level while the seller puts its items in another order. */
export function ReorderLevel({
  title,
  items,
  onSave,
  onCancel,
}: ReorderLevelProps) {
  const { running, failure, run } = useChange();
  const [order, setOrder] = useState(() => items.map((item) => item.id));

  return (
    <ListPage
      title={title}
      trailing={
        <Button
          size="md"
          loading={running !== undefined}
          onClick={() => void run("order", () => onSave(order))}
        >
          Done
        </Button>
      }
    >
      <div className="flex items-center justify-between gap-3 px-4 pt-1">
        <p className="text-body-md text-fg-secondary">
          Drag the items into the order you want.
        </p>
        <Button
          variant="tertiary"
          size="md"
          className="-mr-4 px-4"
          onClick={onCancel}
        >
          Cancel
        </Button>
      </div>
      {failure ? (
        <p role="alert" className="px-4 text-body-md text-error">
          {failure}
        </p>
      ) : null}
      <ReorderList items={items} order={order} onOrder={setOrder} />
    </ListPage>
  );
}

type ReorderListProps = {
  items: Item[];
  /** The ids from top to bottom. */
  order: string[];
  onOrder: (order: string[]) => void;
};

/** The items with a handle to drag each one. The arrow keys work too. */
function ReorderList({ items, order, onOrder }: ReorderListProps) {
  const rows = useRef(new Map<string, HTMLLIElement>());
  const pointerY = useRef(0);
  const [dragged, setDragged] = useState<string>();
  const [moved, setMoved] = useState("");
  const hintId = useId();

  function move(id: string, by: -1 | 1) {
    const from = order.indexOf(id);
    const to = from + by;
    if (to < 0 || to >= order.length) return null;
    onOrder(order.toSpliced(from, 1).toSpliced(to, 0, id));
    return to + 1;
  }

  const follow = useEffectEvent((id: string, ms: number) => {
    const y = pointerY.current;
    const isWide = window.matchMedia("(min-width: 48rem)").matches;
    const above = Math.min(0, y - EDGE - (isWide ? SITE_HEADER : 0));
    const below = Math.max(0, y - (window.innerHeight - EDGE));
    window.scrollBy(0, (above + below) * SCROLL_SPEED * ms);

    // Trade places once the finger is past the middle of the row above or below.
    const middle = (at: number) => {
      const box = rows.current.get(order[at])?.getBoundingClientRect();
      return box ? box.top + box.height / 2 : y;
    };
    const place = order.indexOf(id);
    if (y < middle(place - 1)) move(id, -1);
    else if (y > middle(place + 1)) move(id, 1);
  });

  useEffect(() => {
    if (!dragged) return;
    let before: number | undefined;
    let frame = requestAnimationFrame(function next(now) {
      follow(dragged, now - (before ?? now));
      before = now;
      frame = requestAnimationFrame(next);
    });
    return () => cancelAnimationFrame(frame);
  }, [dragged]);

  function press(event: KeyboardEvent, item: Item) {
    const by = { ArrowUp: -1, ArrowDown: 1 }[event.key] as -1 | 1 | undefined;
    if (!by) return;
    event.preventDefault();
    const place = move(item.id, by);
    if (!place) return;
    setMoved(`${item.name} is now number ${place} of ${order.length}`);
    requestAnimationFrame(() =>
      rows.current.get(item.id)?.scrollIntoView({ block: "nearest" }),
    );
  }

  return (
    <>
      <p id={hintId} className="sr-only">
        Drag it, or press the up and down arrow keys.
      </p>
      <p role="status" className="sr-only">
        {moved}
      </p>
      {/* The rows change places on the screen only. A row that also moves in the page
          would lose the finger that drags it, and the focus. Without the last class,
          some browsers scroll after the row that moved, on top of our own scrolling. */}
      <ol className="flex flex-col gap-2 p-4 pb-24 select-none [reading-flow:flex-visual] [overflow-anchor:none]">
        {items.map((item) => (
          <li
            key={item.id}
            ref={(row) => {
              if (row) rows.current.set(item.id, row);
              return () => {
                rows.current.delete(item.id);
              };
            }}
            style={{ order: order.indexOf(item.id) }}
            className={cn(
              "flex min-h-14 scroll-my-32 items-center gap-2 rounded-xl border border-transparent bg-app pr-4 md:scroll-mt-48",
              item.id === dragged &&
                "z-1 border-line-primary bg-primary-50 shadow-lg",
            )}
          >
            <button
              type="button"
              aria-label={`Move ${item.name}`}
              aria-describedby={hintId}
              onPointerDown={(event) => {
                if (event.button !== 0) return;
                event.currentTarget.setPointerCapture(event.pointerId);
                pointerY.current = event.clientY;
                setDragged(item.id);
              }}
              onPointerMove={(event) => {
                pointerY.current = event.clientY;
              }}
              onLostPointerCapture={() => setDragged(undefined)}
              onKeyDown={(event) => press(event, item)}
              className="flex h-14 w-12 shrink-0 cursor-grab touch-none items-center justify-center rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 active:cursor-grabbing"
            >
              <GripVertical aria-hidden className="size-5" />
            </button>
            <span className="line-clamp-2 text-heading-sm">{item.name}</span>
          </li>
        ))}
      </ol>
    </>
  );
}
