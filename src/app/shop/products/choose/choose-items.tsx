"use client";

import { ChevronDown, CircleCheck, ListChecks } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { BAR, BarText, BottomBar } from "@/components/bottom-bar";
import { CARD, CARD_LINK } from "@/components/card";
import { EmptyState } from "@/components/empty-state";
import { ListPage } from "@/components/list-page";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { howItIsSold } from "@/lib/admin/ezyo-lists";
import {
  countTicked,
  fillShop,
  loadListForShop,
  setTick,
  type FillLinks,
  type ListEntry,
  type Ticks,
} from "@/lib/shop/ezyo-list";
import { photoUrl } from "@/lib/shop/photos";
import { useChange } from "@/lib/use-change";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";
import { LoadFailed, LoadingRows } from "../../shop-gate";

type ChooseItemsProps = { shopId: string; links: FillLinks };

/** Ezyo's list for this kind of shop. Give it a new key for every visit, to start afresh. */
export function ChooseItems({ shopId, links }: ChooseItemsProps) {
  const list = useLoad(shopId, () => loadListForShop(shopId));

  if (list.status === "ready" && list.data.nodes.length > 0) {
    return (
      <Tree
        shopId={shopId}
        links={links}
        asOf={list.data.as_of}
        isEmpty={list.data.is_empty}
        nodes={list.data.nodes}
      />
    );
  }
  return (
    <ListPage title="Choose items" backHref={links.back}>
      {list.status === "loading" ? (
        <LoadingRows />
      ) : list.status === "error" ? (
        <LoadFailed title="We could not load the list" retry={list.reload} />
      ) : (
        <EmptyState
          icon={ListChecks}
          title="No list for this kind of shop yet"
          subtitle="Ezyo is still working on it. Until then, products can be added one by one."
          action={
            <Button asChild>
              <Link href={links.back}>Go back</Link>
            </Button>
          }
        />
      )}
    </ListPage>
  );
}

type TreeProps = ChooseItemsProps & {
  asOf: string;
  isEmpty: boolean;
  nodes: ListEntry[];
};

function Tree({ shopId, links, asOf, isEmpty, nodes }: TreeProps) {
  const router = useRouter();
  const showToast = useToast();
  const { running, failure, run } = useChange();
  // A new shop takes out what it doesn't sell. Later on, nothing comes back by accident.
  const [ticks, setTicks] = useState<Ticks>({
    start: isEmpty,
    changed: new Map(),
  });
  const count = nodes.reduce(
    (sum, node) => sum + countTicked(ticks, node, []),
    0,
  );
  const total = nodes.reduce((sum, { available }) => sum + available, 0);
  const canChoose = total > 0;

  function save() {
    void run("save", async () => {
      const { added, waiting } = await fillShop(shopId, ticks, asOf);
      const all = added + waiting;
      showToast(`${all} ${all === 1 ? "item" : "items"} added`);
      router.replace(waiting > 0 ? links.prices : links.back);
    });
  }

  return (
    <ListPage title="Choose items" backHref={links.back}>
      {canChoose && isEmpty ? (
        <div className={cn(CARD, "mx-4 mt-4 flex flex-col gap-1")}>
          <h2 className="text-heading-sm">
            {total === 1
              ? "The item is already selected"
              : `All ${total} items are already selected`}
          </h2>
          <p className="text-body-md text-fg-secondary">
            Take out what the shop doesn’t sell, then tap Add items. You can
            take out a whole category at once.
          </p>
        </div>
      ) : (
        <p className="px-4 pt-4 text-body-md text-fg-secondary">
          {canChoose
            ? "Select what you want to add. What the shop has already stays as it is."
            : "Everything in Ezyo’s list is in the shop already."}
        </p>
      )}
      <Level
        nodes={nodes}
        above={[]}
        ticks={ticks}
        onTicks={setTicks}
        load={(parentId) =>
          loadListForShop(shopId, parentId, asOf).then((level) => level.nodes)
        }
      />
      <BottomBar>
        {canChoose ? (
          <div className="flex flex-col gap-3">
            {failure ? (
              <p
                role="alert"
                className="rounded-xl bg-app p-4 text-body-md text-error shadow-lg"
              >
                {failure}
              </p>
            ) : null}
            <div className={BAR}>
              <BarText
                title={`${count} selected`}
                note="Next: fill in the prices"
              />
              <Button
                disabled={count === 0}
                loading={running !== undefined}
                onClick={save}
              >
                Add items
              </Button>
            </div>
          </div>
        ) : null}
      </BottomBar>
    </ListPage>
  );
}

type LevelProps = {
  nodes: ListEntry[];
  /** The ids of the categories this is in, from the top down. */
  above: string[];
  ticks: Ticks;
  onTicks: (ticks: Ticks) => void;
  load: (parentId: string) => Promise<ListEntry[]>;
};

function Level({ nodes, ...rest }: LevelProps) {
  return (
    <ul
      className={cn(
        "flex flex-col",
        rest.above.length === 0 ? "gap-3 p-4" : "gap-1 pb-2 pl-3",
      )}
    >
      {nodes.map((node) => (
        <li
          key={node.id}
          className={rest.above.length === 0 ? "rounded-xl bg-app" : undefined}
        >
          {node.details ? (
            <ItemRow node={node} {...rest} />
          ) : (
            <CategoryRow node={node} {...rest} />
          )}
        </li>
      ))}
    </ul>
  );
}

type RowProps = Omit<LevelProps, "nodes"> & { node: ListEntry };

function CategoryRow({ node, above, ticks, onTicks, load }: RowProps) {
  const [isOpen, setOpen] = useState(false);
  const count = countTicked(ticks, node, above);
  const { name, available, in_shop: inShop } = node;

  return (
    <>
      <div className="flex min-h-16 items-center">
        {available > 0 ? (
          <label className="flex size-12 shrink-0 items-center justify-center">
            <span className="sr-only">Everything in {name}</span>
            <Box
              checked={count === available}
              isPartly={count > 0 && count < available}
              onChange={(on) => onTicks(setTick(ticks, node, above, on))}
            />
          </label>
        ) : (
          <Added />
        )}
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => setOpen(!isOpen)}
          className={cn(
            CARD_LINK,
            "flex min-w-0 flex-1 items-center gap-3 self-stretch rounded-xl py-2 pr-4 text-left",
          )}
        >
          <Picture path={node.image_url} />
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-heading-sm wrap-anywhere">{name}</span>
            <span className="text-body-md text-fg-secondary">
              {available === 0
                ? "Already added"
                : `${count} of ${available} selected${inShop > 0 ? `, ${inShop} already added` : ""}`}
            </span>
          </span>
          <ChevronDown
            aria-hidden
            className={cn(
              "size-5 shrink-0 transition-transform",
              isOpen && "rotate-180",
            )}
          />
        </button>
      </div>
      {isOpen ? (
        <Inside
          id={node.id}
          above={[...above, node.id]}
          ticks={ticks}
          onTicks={onTicks}
          load={load}
        />
      ) : null}
    </>
  );
}

/** Loads a category when it is opened. */
function Inside({ id, ...rest }: Omit<LevelProps, "nodes"> & { id: string }) {
  const level = useLoad(id, () => rest.load(id));
  if (level.status === "loading") return <LoadingRows />;
  if (level.status === "error") {
    return (
      <div className="flex items-center gap-3 p-4">
        <p role="alert" className="flex-1 text-body-md">
          We could not load this. Check your internet connection.
        </p>
        <Button variant="secondary" size="md" onClick={level.reload}>
          Try again
        </Button>
      </div>
    );
  }
  return <Level nodes={level.data} {...rest} />;
}

function ItemRow({ node, above, ticks, onTicks }: RowProps) {
  const { name, details, available } = node;
  // Nothing to tick when the shop has it.
  const Row = available > 0 ? "label" : "div";
  return (
    <Row className="flex min-h-14 items-center rounded-xl py-2 pr-4">
      {available > 0 ? (
        <span className="flex size-12 shrink-0 items-center justify-center">
          <Box
            checked={countTicked(ticks, node, above) > 0}
            onChange={(on) => onTicks(setTick(ticks, node, above, on))}
          />
        </span>
      ) : (
        <Added />
      )}
      <Picture path={node.image_url} className="mr-3" />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-label-lg wrap-anywhere">{name}</span>
        <span className="text-body-sm text-fg-secondary">
          {details ? howItIsSold(details) : null}
          {available === 0 ? " · Already added" : null}
        </span>
      </span>
    </Row>
  );
}

/** In the place of the box, for what the shop has already. The words are beside it. */
function Added() {
  return (
    <span className="flex size-12 shrink-0 items-center justify-center">
      <CircleCheck aria-hidden className="size-5 text-fg-brand" />
    </span>
  );
}

type PictureProps = { path: string | null; className?: string };

function Picture({ path, className }: PictureProps): ReactNode {
  return path ? (
    <Image
      src={photoUrl(path)}
      alt=""
      width={40}
      height={40}
      unoptimized
      className={cn("size-10 shrink-0 rounded-md object-cover", className)}
    />
  ) : null;
}

type BoxProps = {
  checked: boolean;
  /** Some of what is inside. A tap then selects all of it. */
  isPartly?: boolean;
  onChange: (on: boolean) => void;
};

function Box({ checked, isPartly = false, onChange }: BoxProps) {
  return (
    <input
      ref={(box) => {
        if (box) box.indeterminate = isPartly;
      }}
      type="checkbox"
      checked={checked}
      onChange={(event) => onChange(event.target.checked)}
      className="size-5 accent-primary-500 outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
    />
  );
}
