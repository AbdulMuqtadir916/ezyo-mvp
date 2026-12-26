"use client";

import { Check, ChevronDown, ChevronRight, History } from "lucide-react";
import { useId, useState } from "react";
import { CARD, CARD_LINK } from "@/components/card";
import { EmptyState } from "@/components/empty-state";
import { ListPage } from "@/components/list-page";
import { Button } from "@/components/ui/button";
import { Chip, ChipGroup } from "@/components/ui/chip";
import { Sheet } from "@/components/ui/sheet";
import {
  loadActivity,
  loadPeople,
  loadShops,
  type ActivityType,
  type Choice,
  type Entry,
  type Filter,
  type Names,
} from "@/lib/activity";
import { tell, toBlocks } from "@/lib/activity-text";
import { formatDay } from "@/lib/shop/orders";
import { useChange } from "@/lib/use-change";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";
import { LoadFailed, LoadingRows, ShopGate } from "../shop-gate";

export function ShopActivity() {
  return (
    <ShopGate title="Activity log" backHref="/shop/manage" needs="owner">
      {(shop) => (
        <ActivityLog key={shop.id} shopId={shop.id} backHref="/shop/manage" />
      )}
    </ShopGate>
  );
}

const TYPES: { type?: ActivityType; label: string }[] = [
  { label: "All" },
  { type: "orders", label: "Orders" },
  { type: "products", label: "Products" },
  { type: "staff", label: "Staff" },
  { type: "shop", label: "Shop" },
  { type: "subscription", label: "Subscription" },
];

type ActivityLogProps = {
  /** Without it this is the log of every shop, for the Super Admin. */
  shopId?: string;
  backHref: string;
  backToLast?: boolean;
};

/** Who changed what and when. Nothing here can be changed. */
export function ActivityLog({ shopId, ...back }: ActivityLogProps) {
  const groupName = useId();
  const [type, setType] = useState<ActivityType>();
  const [person, setPerson] = useState<Choice>();
  const [shop, setShop] = useState<Choice>();
  const [choosing, setChoosing] = useState<"person" | "shop">();
  const inShop = shopId ?? shop?.id;
  const filter = { shopId: inShop, personId: person?.id, type };

  return (
    <>
      <ListPage title="Activity log" {...back}>
        <div className={cn(CARD, "mx-4 mt-4 flex flex-col gap-4")}>
          <ChipGroup label="Changes to">
            {TYPES.map((one) => (
              <Chip
                key={one.label}
                type="radio"
                name={groupName}
                checked={type === one.type}
                onChange={() => setType(one.type)}
              >
                {one.label}
              </Chip>
            ))}
          </ChipGroup>
          <div className="flex flex-wrap gap-2">
            {shopId ? null : (
              <ChoiceButton onClick={() => setChoosing("shop")}>
                {shop ? `In ${shop.name}` : "In all shops"}
              </ChoiceButton>
            )}
            <ChoiceButton onClick={() => setChoosing("person")}>
              {person ? `By ${person.name}` : "By everyone"}
            </ChoiceButton>
          </div>
        </div>
        <Entries
          key={JSON.stringify(filter)}
          filter={filter}
          showShop={!inShop}
          showAll={
            type || person || shop
              ? () => {
                  setType(undefined);
                  setPerson(undefined);
                  setShop(undefined);
                }
              : undefined
          }
        />
      </ListPage>
      {choosing === "person" ? (
        <ChoiceSheet
          title="Changes by"
          all="Everyone"
          load={() => loadPeople(inShop)}
          chosen={person}
          onChoose={setPerson}
          onClose={() => setChoosing(undefined)}
        />
      ) : null}
      {choosing === "shop" ? (
        <ChoiceSheet
          title="Changes in"
          all="All shops"
          load={loadShops}
          chosen={shop}
          onChoose={(choice) => {
            setShop(choice);
            // Someone else works there.
            setPerson(undefined);
          }}
          onClose={() => setChoosing(undefined)}
        />
      ) : null}
    </>
  );
}

type ChoiceButtonProps = { onClick: () => void; children: string };

function ChoiceButton({ onClick, children }: ChoiceButtonProps) {
  return (
    <Button
      variant="secondary"
      size="md"
      aria-haspopup="dialog"
      className="max-w-full"
      onClick={onClick}
    >
      <span className="truncate">{children}</span>
      <ChevronDown aria-hidden />
    </Button>
  );
}

type ChoiceSheetProps = {
  title: string;
  /** What it says when nothing is chosen. */
  all: string;
  load: () => Promise<Choice[]>;
  chosen?: Choice;
  onChoose: (choice?: Choice) => void;
  onClose: () => void;
};

function ChoiceSheet({
  title,
  all,
  load,
  chosen,
  onChoose,
  onClose,
}: ChoiceSheetProps) {
  const choices = useLoad(title, load);

  if (choices.status !== "ready") {
    return (
      <Sheet title={title} onClose={onClose}>
        {choices.status === "loading" ? (
          <LoadingRows />
        ) : (
          <LoadFailed
            title="We could not load the list"
            retry={choices.reload}
          />
        )}
      </Sheet>
    );
  }

  return (
    <Sheet title={title} onClose={onClose}>
      <ul>
        {[undefined, ...choices.data].map((choice) => {
          const isChosen = choice?.id === chosen?.id;
          return (
            <li key={choice?.id ?? "all"}>
              <button
                type="button"
                aria-pressed={isChosen}
                onClick={() => {
                  onChoose(choice);
                  onClose();
                }}
                className="flex min-h-13 w-full items-center gap-4 rounded-md py-2 text-left text-body-lg wrap-anywhere outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 active:bg-surface-1"
              >
                <span className="min-w-0 flex-1">{choice?.name ?? all}</span>
                {isChosen ? (
                  <Check aria-hidden className="size-6 shrink-0" />
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}

type Page = Awaited<ReturnType<typeof loadActivity>>;
type Told = { entry: Entry; names: Names };

type EntriesProps = {
  filter: Filter;
  /** The log of several shops says where it was. */
  showShop: boolean;
  /** Undefined when nothing is filtered. */
  showAll?: () => void;
};

function Entries({ filter, showShop, showAll }: EntriesProps) {
  const newest = useLoad("newest", () => loadActivity(filter));
  const more = useChange();
  const [older, setOlder] = useState<{ after: string | null; pages: Page[] }>();
  const [opened, setOpened] = useState<Told>();

  if (newest.status === "loading") return <LoadingRows />;
  if (newest.status === "error") {
    return (
      <LoadFailed title="We could not load the log" retry={newest.reload} />
    );
  }
  if (newest.data.entries.length === 0) {
    return showAll ? (
      <EmptyState
        icon={History}
        title="No changes like that"
        subtitle="Nothing in the log fits what you chose."
        action={<Button onClick={showAll}>Show everything</Button>}
      />
    ) : (
      <EmptyState
        icon={History}
        title="Nothing has changed yet"
        subtitle="Changes to orders, products and staff will show up here."
      />
    );
  }

  // When the first page is loaded again, new entries can push others off it. The older
  // pages don't follow it any more then.
  const first = newest.data;
  const pages = [first, ...(older?.after === first.next ? older.pages : [])];
  const next = pages.at(-1)?.next;

  function showMore() {
    void more.run("more", async () => {
      const page = await loadActivity(filter, next ?? undefined);
      setOlder({ after: first.next, pages: [...pages.slice(1), page] });
    });
  }

  return (
    <>
      <ul className="flex flex-col gap-3 p-4">
        {pages.flatMap(({ entries, names }, page) =>
          entries.map((entry, place) => (
            <li
              // Two shops with the same name can have an entry of the same moment.
              key={`${entry.at} ${entry.type} ${entry.changes[0].id}`}
            >
              <EntryButton
                entry={entry}
                names={names}
                showShop={showShop}
                // The button for more went down, or away.
                autoFocus={page > 0 && place === 0}
                onClick={() => setOpened({ entry, names })}
              />
            </li>
          )),
        )}
      </ul>
      {next ? (
        <div className="flex flex-col gap-3 px-4 pb-6">
          {more.failure ? (
            <p role="alert" className="text-body-md text-error">
              {more.failure}
            </p>
          ) : null}
          <Button
            variant="secondary"
            loading={more.running !== undefined}
            onClick={showMore}
          >
            Show more
          </Button>
        </div>
      ) : null}
      {opened ? (
        <EntrySheet {...opened} onClose={() => setOpened(undefined)} />
      ) : null}
    </>
  );
}

type EntryButtonProps = Told & {
  showShop: boolean;
  autoFocus: boolean;
  onClick: () => void;
};

function EntryButton({
  entry,
  names,
  showShop,
  autoFocus,
  onClick,
}: EntryButtonProps) {
  const { deed, values } = tell(entry, names);

  return (
    <button
      type="button"
      autoFocus={autoFocus}
      onClick={onClick}
      className={cn(
        CARD,
        CARD_LINK,
        "flex w-full items-center gap-3 text-left",
      )}
    >
      <span className="flex min-w-0 flex-1 flex-col gap-1 wrap-anywhere">
        <span className="text-heading-sm">{deed}</span>
        {values ? <span className="text-body-md">{values}</span> : null}
        <span className="text-body-sm text-fg-secondary">
          <When entry={entry} showShop={showShop} />
        </span>
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0" />
    </button>
  );
}

function When({ entry, showShop }: { entry: Entry; showShop: boolean }) {
  return (
    <>
      <time dateTime={entry.at}>{formatDay(entry.at)}</time>
      {showShop ? ` · ${entry.shop ?? "All shops"}` : null}
    </>
  );
}

function EntrySheet({ entry, names, onClose }: Told & { onClose: () => void }) {
  return (
    <Sheet title={tell(entry, names).deed} onClose={onClose}>
      <p className="text-body-md text-fg-secondary">
        <When entry={entry} showShop />
      </p>
      {toBlocks(entry, names).map(({ title, rows }, place) => (
        <table
          key={place}
          className="w-full table-fixed text-left text-body-md wrap-anywhere"
        >
          <caption className="pt-2 pb-1 text-left text-heading-sm">
            {title}
          </caption>
          <thead className="text-label-md text-fg-secondary">
            <tr>
              <td />
              <th scope="col" className="py-2 pr-3 font-normal">
                Before
              </th>
              <th scope="col" className="py-2 font-normal">
                After
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ label, before, after }, row) => (
              <tr key={row} className="border-t border-line align-top">
                <th
                  scope="row"
                  className="py-2 pr-3 font-normal text-fg-secondary"
                >
                  {label}
                </th>
                <td className="py-2 pr-3">{before}</td>
                <td className="py-2">{after}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}
    </Sheet>
  );
}
