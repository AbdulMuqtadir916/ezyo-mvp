"use client";

import { CircleCheck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Fragment, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { CARD } from "@/components/card";
import { EmptyState } from "@/components/empty-state";
import { ListPage } from "@/components/list-page";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetButtons } from "@/components/ui/sheet";
import { howItIsSold } from "@/lib/admin/ezyo-lists";
import { hasLeft } from "@/lib/has-left";
import { formatPaise, toPaise, toPriceText } from "@/lib/money";
import {
  byCategory,
  dropWaitingItems,
  loadWaitingItems,
  pricedBy,
  priceWaitingItem,
  type FillLinks,
  type WaitingItem,
} from "@/lib/shop/ezyo-list";
import { photoUrl } from "@/lib/shop/photos";
import { useChange } from "@/lib/use-change";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";
import { LoadFailed, LoadingRows } from "../../shop-gate";

type Result = "priced" | "left out";

type PriceItemsProps = { shopId: string; links: FillLinks };

/** What the shop chose from Ezyo's list and can't sell yet. Give it a new key for every visit. */
export function PriceItems({ shopId, links }: PriceItemsProps) {
  const waiting = useLoad(shopId, () => loadWaitingItems(shopId));
  // A row stays where it is when it is done, so that nothing moves under a finger.
  const [done, setDone] = useState<ReadonlyMap<string, Result>>(new Map());
  // A whole category that was taken out does go: that was one tap on purpose.
  const [dropped, setDropped] = useState<ReadonlySet<string>>(new Set());
  const items = (waiting.data ?? []).filter(({ id }) => !dropped.has(id));
  const left = items.filter(({ id }) => !done.has(id)).length;
  // Prices stay on the screen, so that the last one can be corrected too.
  const isOver = left === 0 && ![...done.values()].includes("priced");
  const categories = byCategory(items);

  return (
    <ListPage title="Needs a price" backHref={links.back}>
      {waiting.status === "loading" ? (
        <LoadingRows />
      ) : waiting.status === "error" ? (
        <LoadFailed
          title="We could not load the items"
          retry={waiting.reload}
        />
      ) : isOver ? (
        <EmptyState
          icon={CircleCheck}
          title="No items are waiting for a price"
          subtitle="Customers see the items with a price once the shop is open for orders."
          action={
            <Button asChild>
              <Link href={links.back}>Done</Link>
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-6 p-4">
          <p className="text-body-md text-fg-secondary">
            <span role="status">
              {left === 0
                ? "No items are waiting for a price."
                : `${left} ${left === 1 ? "item needs" : "items need"} a price.`}
            </span>{" "}
            {left === 0
              ? "Customers see the items with a price once the shop is open for orders."
              : "Customers don’t see them until then. Every price is saved at once, so you can stop and go on later."}
          </p>
          {categories.length > 1 ? (
            <nav aria-label="Categories" className="flex flex-wrap gap-2">
              {categories.map(({ key, title }) => (
                <Button
                  key={key}
                  variant="secondary"
                  size="md"
                  onClick={() => {
                    const heading = document.getElementById(`category-${key}`);
                    heading?.scrollIntoView();
                    heading?.focus({ preventScroll: true });
                  }}
                >
                  {title || "Other items"}
                </Button>
              ))}
            </nav>
          ) : null}
          {categories.map(({ key, title, items, parts }) => (
            <Category
              key={key}
              shopId={shopId}
              id={key}
              title={title || (categories.length > 1 ? "Other items" : "")}
              open={items.filter(({ id }) => !done.has(id))}
              onDropped={(ids) =>
                setDropped((old) => new Set([...old, ...ids]))
              }
            >
              {parts.map((part) => (
                <Fragment key={part.key}>
                  {part.title ? (
                    <h3 className="mt-2 text-label-lg wrap-anywhere">
                      {part.title}
                    </h3>
                  ) : null}
                  <ul className="flex flex-col gap-3">
                    {part.items.map((item) => (
                      <li key={item.id}>
                        <Row
                          shopId={shopId}
                          item={item}
                          onDone={(result) =>
                            setDone((old) => new Map(old).set(item.id, result))
                          }
                        />
                      </li>
                    ))}
                  </ul>
                </Fragment>
              ))}
            </Category>
          ))}
          {left === 0 ? (
            <Button asChild>
              <Link href={links.back}>Done</Link>
            </Button>
          ) : null}
        </div>
      )}
    </ListPage>
  );
}

type CategoryProps = {
  shopId: string;
  id: string;
  title: string;
  /** The items that still need a price. */
  open: WaitingItem[];
  onDropped: (ids: string[]) => void;
  children: ReactNode;
};

/** A main category, such as Mutton. All that is left in it can be taken out at once. */
function Category({
  shopId,
  id,
  title,
  open,
  onDropped,
  children,
}: CategoryProps) {
  const showToast = useToast();
  const { running, failure, run } = useChange();
  const [isAsking, setAsking] = useState(false);
  const count = `${open.length} ${open.length === 1 ? "item" : "items"}`;

  return (
    <section className="flex flex-col gap-3">
      {title ? (
        <div className="flex min-h-11 items-center justify-between gap-3">
          <h2
            id={`category-${id}`}
            tabIndex={-1}
            className="scroll-mt-24 rounded-sm text-heading-md wrap-anywhere outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 md:scroll-mt-40"
          >
            {title}
          </h2>
          {open.length > 0 ? (
            <Button
              variant="tertiary"
              size="md"
              className="shrink-0 px-3"
              aria-label={`Don’t sell any: ${title}`}
              onClick={() => setAsking(true)}
            >
              Don’t sell any
            </Button>
          ) : null}
        </div>
      ) : null}
      {children}
      {isAsking && open.length > 0 ? (
        <Sheet title={`Take out ${count}?`} onClose={() => setAsking(false)}>
          {failure ? (
            <p role="alert" className="text-body-md text-error">
              {failure}
            </p>
          ) : null}
          <p className="text-body-md text-fg-secondary">
            Everything in {title} that still needs a price goes. You can add it
            again from Ezyo’s list. Items with a price stay.
          </p>
          <SheetButtons>
            <Button variant="secondary" onClick={() => setAsking(false)}>
              Cancel
            </Button>
            <Button
              loading={running !== undefined}
              onClick={() =>
                void run("drop", async () => {
                  const ids = open.map((item) => item.id);
                  await dropWaitingItems(shopId, ids);
                  showToast(`${count} taken out`);
                  setAsking(false);
                  onDropped(ids);
                })
              }
            >
              Take out
            </Button>
          </SheetButtons>
        </Sheet>
      ) : null}
    </section>
  );
}

type RowProps = {
  shopId: string;
  item: WaitingItem;
  onDone: (result: Result) => void;
};

function Row({ shopId, item, onDone }: RowProps) {
  const showToast = useToast();
  const { running, failure, run } = useChange();
  const [text, setText] = useState("");
  const [isWrong, setWrong] = useState(false);
  /** What is saved. A price of null: its sizes have different ones. */
  const [saved, setSaved] = useState<{ price: number | null } | "left out">();
  const [isCorrecting, setCorrecting] = useState(false);
  const [note, setNote] = useState("");
  const by = pricedBy(item);
  const [photo] = item.image_urls;
  const row = useRef<HTMLDivElement>(null);

  /** The box goes away when the item is done. Whoever is in this row goes on to the next box. */
  function finish(result: Result, wasHere: boolean) {
    const active = document.activeElement;
    const isHere = active === document.body || row.current?.contains(active);
    if (wasHere && isHere) {
      const boxes = [
        ...document.querySelectorAll<HTMLInputElement>("input[name=price]"),
      ];
      const own = boxes.findIndex((box) => row.current?.contains(box));
      (boxes[own + 1] ?? row.current)?.focus();
    }
    onDone(result);
  }
  const isHere = () => row.current?.contains(document.activeElement) ?? false;

  const price = typeof saved === "object" ? saved.price : undefined;

  function save() {
    if (!text.trim()) return;
    const typed = toPaise(text);
    setWrong(typed === null);
    if (typed === null) return;
    if (typed === price) {
      setCorrecting(false);
      return;
    }
    const wasHere = isHere();
    void run("save", async () => {
      const now = await priceWaitingItem(item.id, typed, price ?? undefined);
      if (now.moved) {
        showToast(
          `${item.name} is at the top level of the products: its category can’t hold it any more`,
        );
      }
      setSaved({ price: now.price });
      setCorrecting(false);
      setNote(
        now.price === typed
          ? ""
          : now.price === null
            ? "Not changed: its sizes have their own prices already."
            : `Not changed: ${formatPaise(now.price)} was saved already. Tap Change to correct it.`,
      );
      // With a note, the row is where to go on reading.
      if (wasHere && now.price !== typed) row.current?.focus();
      finish("priced", wasHere && now.price === typed);
    });
  }

  return (
    <div
      ref={row}
      tabIndex={-1}
      className={cn(
        CARD,
        "flex flex-col gap-3 outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40",
      )}
    >
      <div className="flex items-center gap-3">
        {photo ? (
          <Image
            src={photoUrl(photo)}
            alt=""
            width={48}
            height={48}
            unoptimized
            className="size-12 shrink-0 rounded-md object-cover"
          />
        ) : null}
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-heading-sm wrap-anywhere">{item.name}</span>
          <span className="text-body-sm text-fg-secondary">
            {howItIsSold(item)}
          </span>
        </span>
        {saved && !isCorrecting ? (
          <span className="flex shrink-0 items-center gap-1 text-label-md text-fg-brand">
            <CircleCheck aria-hidden className="size-4" />
            {saved === "left out"
              ? "Left out"
              : saved.price === null
                ? "Has prices"
                : `${formatPaise(saved.price)} / ${by}`}
          </span>
        ) : null}
        {price && !isCorrecting ? (
          <Button
            variant="tertiary"
            size="md"
            className="shrink-0 px-3"
            aria-label={`Change the price of ${item.name}`}
            onClick={() => {
              setText(toPriceText(price));
              setNote("");
              setCorrecting(true);
            }}
          >
            Change
          </Button>
        ) : null}
      </div>
      {note ? (
        <p role="alert" className="text-body-sm text-error">
          {note}
        </p>
      ) : null}
      {saved && !isCorrecting ? null : (
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
          // Not on the way to "Don't sell": that would save a price nobody wants.
          onBlur={(event) => {
            if (hasLeft(event)) save();
          }}
          className="flex items-start gap-2"
        >
          <div className="min-w-0 flex-1">
            <Input
              label={`Price in rupees for each ${by}`}
              aria-label={`Price in rupees for each ${by}, ${item.name}`}
              name="price"
              inputMode="decimal"
              enterKeyHint="next"
              autoComplete="off"
              autoFocus={isCorrecting}
              value={text}
              // Not disabled: that would take the keyboard away.
              readOnly={running !== undefined}
              onChange={(event) => setText(event.target.value)}
              error={
                isWrong ? "Enter an amount such as 299 or 299.50." : failure
              }
            />
          </div>
          {isCorrecting ? (
            <Button
              variant="tertiary"
              className="mt-7 px-3 text-label-md"
              aria-label={`Keep the price of ${item.name}`}
              disabled={running !== undefined}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => {
                // First without the box: moving the focus out of it would save.
                flushSync(() => {
                  setWrong(false);
                  setCorrecting(false);
                });
                row.current?.focus();
              }}
            >
              Cancel
            </Button>
          ) : (
            <Button
              variant="tertiary"
              className="mt-7 px-3 text-label-md"
              aria-label={`Don’t sell ${item.name}`}
              loading={running === "drop"}
              // The box keeps its focus. Otherwise a half-typed price would be saved first.
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => {
                const wasHere = isHere();
                void run("drop", async () => {
                  await dropWaitingItems(shopId, [item.id]);
                  setSaved("left out");
                  finish("left out", wasHere);
                });
              }}
            >
              Don’t sell
            </Button>
          )}
        </form>
      )}
    </div>
  );
}
