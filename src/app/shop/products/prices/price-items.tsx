"use client";

import { CircleCheck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { CARD } from "@/components/card";
import { EmptyState } from "@/components/empty-state";
import { ListPage } from "@/components/list-page";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { howItIsSold } from "@/lib/admin/ezyo-lists";
import { formatPaise, toPaise } from "@/lib/money";
import {
  byCategory,
  dropWaitingItem,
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

type PriceItemsProps = { shopId: string; links: FillLinks };

/** What the shop chose from Ezyo's list and can't sell yet. Give it a new key for every visit. */
export function PriceItems({ shopId, links }: PriceItemsProps) {
  const waiting = useLoad(shopId, () => loadWaitingItems(shopId));
  // A row stays where it is when it is done, so that nothing moves under a finger.
  const [done, setDone] = useState<ReadonlyMap<string, string>>(new Map());
  const left = waiting.data?.filter(({ id }) => !done.has(id)).length;

  return (
    <ListPage title="Needs a price" backHref={links.back}>
      {waiting.status === "loading" ? (
        <LoadingRows />
      ) : waiting.status === "error" ? (
        <LoadFailed
          title="We could not load the items"
          retry={waiting.reload}
        />
      ) : left === 0 ? (
        <EmptyState
          icon={CircleCheck}
          title="Every item has a price"
          subtitle="Customers see them once the shop is open for orders."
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
              {left} {left === 1 ? "item needs" : "items need"} a price.
            </span>{" "}
            Customers don’t see them until then. Every price is saved at once,
            so you can stop and go on later.
          </p>
          {byCategory(waiting.data).map(({ key, title, items }) => (
            <section key={key} className="flex flex-col gap-3">
              {title ? (
                <h2 className="text-heading-sm wrap-anywhere">{title}</h2>
              ) : null}
              <ul className="flex flex-col gap-3">
                {items.map((item) => (
                  <li key={item.id}>
                    <Row
                      item={item}
                      result={done.get(item.id)}
                      onDone={(result) =>
                        setDone((old) => new Map(old).set(item.id, result))
                      }
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </ListPage>
  );
}

type RowProps = {
  item: WaitingItem;
  /** What became of it, once it is done. */
  result?: string;
  onDone: (result: string) => void;
};

function Row({ item, result, onDone }: RowProps) {
  const showToast = useToast();
  const { running, failure, run } = useChange();
  const [text, setText] = useState("");
  const [isWrong, setWrong] = useState(false);
  const by = pricedBy(item);
  const [photo] = item.image_urls;

  function save() {
    if (!text.trim()) return;
    const price = toPaise(text);
    setWrong(price === null);
    if (price === null) return;
    void run("save", async () => {
      if (await priceWaitingItem(item.id, price)) {
        showToast(
          `${item.name} is at the top level of the products: its category can’t hold it any more`,
        );
      }
      onDone(`${formatPaise(price)} / ${by}`);
    });
  }

  return (
    <div className={cn(CARD, "flex flex-col gap-3")}>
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
        {result ? (
          <span className="flex shrink-0 items-center gap-1 text-label-md text-fg-brand">
            <CircleCheck aria-hidden className="size-4" />
            {result}
          </span>
        ) : null}
      </div>
      {result ? null : (
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
          className="flex items-start gap-2"
        >
          <div className="min-w-0 flex-1">
            <Input
              label={`Price in rupees for each ${by}`}
              aria-label={`Price in rupees for each ${by}, ${item.name}`}
              name="price"
              inputMode="decimal"
              enterKeyHint="done"
              autoComplete="off"
              value={text}
              // Not disabled: that would take the keyboard away.
              readOnly={running !== undefined}
              onChange={(event) => setText(event.target.value)}
              onBlur={save}
              error={
                isWrong ? "Enter an amount such as 299 or 299.50." : failure
              }
            />
          </div>
          <Button
            variant="tertiary"
            className="mt-7 px-3 text-label-md"
            aria-label={`Don’t sell ${item.name}`}
            loading={running === "drop"}
            // The box keeps its focus. Otherwise a half-typed price would be saved first.
            onPointerDown={(event) => event.preventDefault()}
            onClick={() =>
              void run("drop", async () => {
                await dropWaitingItem(item.id);
                onDone("Left out");
              })
            }
          >
            Don’t sell
          </Button>
        </form>
      )}
    </div>
  );
}
