"use client";

import {
  ArrowUpDown,
  ChevronRight,
  EllipsisVertical,
  Folder,
  FolderPlus,
  FolderX,
  Package,
  Plus,
  Shapes,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ReorderLevel } from "@/app/shop/products/reorder-list";
import { QuestionSheet } from "@/app/shop/question-sheet";
import { LoadFailed, LoadingRows } from "@/app/shop/shop-gate";
import { Breadcrumb } from "@/components/breadcrumb";
import { CARD, CARD_LINK } from "@/components/card";
import { EmptyState } from "@/components/empty-state";
import { WidePage } from "@/components/list-page";
import { useToast } from "@/components/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { loadShopCategories } from "@/lib/admin/categories";
import {
  countLine,
  draftAfter,
  howItIsSold,
  loadListCategories,
  loadListLevel,
  loadListSizes,
  publishList,
  saveListOrder,
  type ListCategory,
  type ListItem,
} from "@/lib/admin/ezyo-lists";
import { loadPresets } from "@/lib/admin/size-lists";
import { pathTo, whyNotHere } from "@/lib/shop/catalogue";
import { photoUrl } from "@/lib/shop/photos";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";
import { CatalogueNav } from "../catalogue-nav";
import { CategoryPicture } from "../category-picture";
import { AddItemForm, AddItemSheet } from "./add-item";
import { ItemTable } from "./item-table";
import { FolderSheet, NodeSheet, type ListNode } from "./node-sheet";

/** ?list=<kind of shop>&in=<category id> says what is open. */
const levelHref = (listId: string, categoryId: string | null) =>
  `/admin/catalogue/items?list=${listId}${categoryId ? `&in=${categoryId}` : ""}`;

/** Ezyo's ready-made lists: one for each kind of shop. */
export function EzyoItems() {
  const search = useSearchParams();
  const [listId, parentId] = [search.get("list"), search.get("in")];

  return listId ? (
    <Level
      key={`${listId} ${parentId ?? ""}`}
      listId={listId}
      parentId={parentId}
    />
  ) : (
    <Lists />
  );
}

function Lists() {
  const lists = useLoad("lists", async () => {
    const [kinds, sizes] = await Promise.all([
      loadShopCategories(),
      loadListSizes(),
    ]);
    return kinds.map((kind) => ({
      kind,
      size: sizes.find((size) => size.shop_category_id === kind.id) ?? {
        items: 0,
        published: 0,
      },
    }));
  });

  return (
    <WidePage title="Items" backHref="/admin" backToLast>
      <CatalogueNav current="items" />
      <p className="px-4 text-body-md text-fg-secondary">
        What a new shop can start from. Choose a kind of shop.
      </p>
      {lists.status === "loading" ? (
        <LoadingRows />
      ) : lists.status === "error" ? (
        <LoadFailed title="We could not load the lists" retry={lists.reload} />
      ) : lists.data.length === 0 ? (
        <EmptyState
          icon={Shapes}
          title="No shop categories yet"
          subtitle="Add one first. Each has a list of its own."
        />
      ) : (
        <ul className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
          {lists.data.map(({ kind, size }) => (
            <li key={kind.id}>
              <Link
                href={levelHref(kind.id, null)}
                className={cn(
                  CARD,
                  CARD_LINK,
                  "flex h-full min-h-16 items-center gap-3",
                )}
              >
                <CategoryPicture category={kind} />
                <span className="flex min-w-0 flex-1 flex-col gap-1 wrap-anywhere">
                  <span className="text-heading-sm">{kind.name}</span>
                  <span className="text-body-md text-fg-secondary">
                    {countLine(size)}
                  </span>
                </span>
                <ChevronRight aria-hidden className="size-6 shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </WidePage>
  );
}

type LevelProps = { listId: string; parentId: string | null };

type Opened =
  | { sheet: "node"; node: ListNode; button: Element }
  | { sheet: "add item" | "add category" | "publish" };

function Level({ listId, parentId }: LevelProps) {
  const showToast = useToast();
  const [opened, setOpened] = useState<Opened>();
  const [sorting, setSorting] = useState<{ id: string; name: string }[]>();
  const level = useLoad(`${listId} ${parentId ?? ""}`, async () => {
    const [kinds, categories, nodes, sizeLists] = await Promise.all([
      loadShopCategories(),
      loadListCategories(listId),
      loadListLevel(listId, parentId),
      loadPresets(),
    ]);
    const byId = new Map(categories.map((one) => [one.id, one]));
    return {
      kind: kinds.find(({ id }) => id === listId),
      path: pathTo(categories, parentId),
      parent: parentId ? byId.get(parentId) : undefined,
      nodes,
      folders: nodes.flatMap(({ id }) => byId.get(id) ?? []),
      items: nodes.filter((node): node is ListItem => node.list_item !== null),
      sizeLists,
    };
  });
  const { data } = level;
  const close = () => setOpened(undefined);

  // It ends when the list is loaded again, so the old order does not flash by.
  if (sorting && sorting === data?.nodes) {
    return (
      <ReorderLevel
        title={data.parent?.name ?? data.kind?.name ?? "Items"}
        items={sorting}
        onSave={async (order) => {
          await saveListOrder(listId, parentId, order);
          showToast("Order saved");
          level.reload();
        }}
        onCancel={() => setSorting(undefined)}
      />
    );
  }

  const isGone = data && (!data.kind || !data.path);
  const notHere = whyNotHere(data?.parent);
  const drafts = data?.parent ? data.parent.items - data.parent.published : 0;
  const openNode = (node: ListNode, button: Element) =>
    setOpened({ sheet: "node", node, button });

  return (
    <>
      <WidePage
        title={data?.parent?.name ?? data?.kind?.name ?? "Items"}
        backHref={
          data?.parent
            ? levelHref(listId, data.parent.parent_id)
            : "/admin/catalogue/items"
        }
        trailing={
          data && !isGone && !notHere.product ? (
            // On a wide screen, the form for a new item is always there.
            <Button
              size="md"
              className="md:hidden"
              onClick={() => setOpened({ sheet: "add item" })}
            >
              <Plus aria-hidden />
              Add item
            </Button>
          ) : null
        }
      >
        {level.status === "loading" ? (
          <LoadingRows />
        ) : level.status === "error" ? (
          <LoadFailed title="We could not load the list" retry={level.reload} />
        ) : isGone ? (
          <EmptyState
            icon={FolderX}
            title="This category no longer exists"
            subtitle="Someone may have removed it."
            action={
              <Button asChild>
                <Link href="/admin/catalogue/items">All lists</Link>
              </Button>
            }
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-x-3 px-4 pt-1">
              <Breadcrumb
                top={level.data.kind?.name ?? "Items"}
                path={level.data.path ?? []}
                href={(id) => levelHref(listId, id)}
              />
              <div className="-mx-4 flex flex-wrap items-center">
                {drafts > 0 ? (
                  <Button
                    variant="tertiary"
                    size="md"
                    className="px-4"
                    onClick={() => setOpened({ sheet: "publish" })}
                  >
                    Publish {drafts} {drafts === 1 ? "draft" : "drafts"}
                  </Button>
                ) : null}
                {notHere.category ? null : (
                  <Button
                    variant="tertiary"
                    size="md"
                    className="px-4"
                    onClick={() => setOpened({ sheet: "add category" })}
                  >
                    <FolderPlus aria-hidden />
                    Add category
                  </Button>
                )}
                {level.data.nodes.length > 1 ? (
                  <Button
                    variant="tertiary"
                    size="md"
                    className="px-4"
                    onClick={() => setSorting(level.data.nodes)}
                  >
                    <ArrowUpDown aria-hidden />
                    Reorder
                  </Button>
                ) : null}
              </div>
            </div>

            {level.data.nodes.length === 0 ? (
              <EmptyState
                icon={Package}
                title="Nothing here yet"
                subtitle="Add a category, such as Vegetables, or an item."
              />
            ) : null}
            {level.data.folders.length > 0 ? (
              <ul className="grid gap-3 p-4 pt-3 sm:grid-cols-2 lg:grid-cols-3">
                {level.data.folders.map((folder) => (
                  <li key={folder.id}>
                    <FolderRow
                      folder={folder}
                      href={levelHref(listId, folder.id)}
                      onActions={(button) => openNode(folder, button)}
                    />
                  </li>
                ))}
              </ul>
            ) : null}
            {level.data.items.length > 0 ? (
              <>
                <ul className="flex flex-col gap-3 p-4 pt-3 md:hidden">
                  {level.data.items.map((item) => (
                    <li key={item.id}>
                      <ItemRow
                        item={item}
                        onActions={(button) => openNode(item, button)}
                      />
                    </li>
                  ))}
                </ul>
                <ItemTable
                  items={level.data.items}
                  onActions={openNode}
                  onSaved={level.reload}
                />
              </>
            ) : null}
            {notHere.product ? null : (
              <div className="p-4 pt-0 max-md:hidden">
                <AddItemForm
                  listId={listId}
                  parentId={parentId}
                  start={draftAfter(level.data.items.at(-1))}
                  sizeLists={level.data.sizeLists}
                  onAdded={level.reload}
                />
              </div>
            )}
          </>
        )}
      </WidePage>

      {opened?.sheet === "node" ? (
        <NodeSheet
          key={opened.node.id}
          {...opened}
          listId={listId}
          sizeLists={data?.sizeLists ?? []}
          onClose={close}
          onChanged={level.reload}
        />
      ) : opened?.sheet === "add item" ? (
        <AddItemSheet
          listId={listId}
          parentId={parentId}
          start={draftAfter(data?.items.at(-1))}
          sizeLists={data?.sizeLists ?? []}
          onAdded={level.reload}
          onClose={close}
        />
      ) : opened?.sheet === "add category" ? (
        <FolderSheet
          listId={listId}
          parentId={parentId}
          onSaved={level.reload}
          onClose={close}
        />
      ) : opened?.sheet === "publish" && data?.parent ? (
        <PublishSheet
          category={data.parent}
          drafts={drafts}
          onSaved={level.reload}
          onClose={close}
        />
      ) : null}
    </>
  );
}

type PublishSheetProps = {
  category: ListCategory;
  drafts: number;
  onSaved: () => void;
  onClose: () => void;
};

function PublishSheet({
  category,
  drafts,
  onSaved,
  onClose,
}: PublishSheetProps) {
  const showToast = useToast();
  return (
    <QuestionSheet
      title={`Publish everything in ${category.name}?`}
      button="Publish"
      save={async () => {
        await publishList(category.id, true);
        showToast("Published");
        onSaved();
      }}
      onClose={onClose}
    >
      {() => (
        <p className="text-body-md text-fg-secondary">
          {drafts === 1 ? "1 draft is" : `${drafts} drafts are`} then ready for
          shops to choose.
        </p>
      )}
    </QuestionSheet>
  );
}

type FolderRowProps = {
  folder: ListCategory;
  href: string;
  /** Gets the button that was tapped. */
  onActions: (button: Element) => void;
};

function FolderRow({ folder, href, onActions }: FolderRowProps) {
  return (
    <div className="flex h-full min-h-20 items-center rounded-xl bg-app">
      <Link
        href={href}
        className={cn(
          CARD_LINK,
          "flex min-w-0 flex-1 items-center gap-3 self-stretch rounded-xl p-3",
        )}
      >
        {folder.image_urls[0] ? (
          <Image
            src={photoUrl(folder.image_urls[0])}
            alt=""
            width={56}
            height={56}
            unoptimized
            className="size-14 shrink-0 rounded-md object-cover"
          />
        ) : (
          <span className="flex size-14 shrink-0 items-center justify-center rounded-md bg-primary-50 text-fg-brand">
            <Folder aria-hidden className="size-6" />
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="line-clamp-2 text-heading-sm">{folder.name}</span>
          <span className="text-body-md text-fg-secondary">
            {countLine(folder)}
          </span>
        </span>
        <ChevronRight aria-hidden className="size-5 shrink-0" />
      </Link>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`Change ${folder.name}`}
        onClick={(event) => onActions(event.currentTarget)}
        className={cn(
          CARD_LINK,
          "flex size-12 shrink-0 items-center justify-center rounded-full",
        )}
      >
        <EllipsisVertical aria-hidden className="size-5" />
      </button>
    </div>
  );
}

type ItemRowProps = { item: ListItem; onActions: (button: Element) => void };

/** For phones. A wide screen has the table. */
function ItemRow({ item, onActions }: ItemRowProps) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={(event) => onActions(event.currentTarget)}
      className={cn(
        CARD,
        CARD_LINK,
        "flex min-h-16 w-full items-center gap-3 text-left",
      )}
    >
      <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <span className="text-heading-sm wrap-anywhere">{item.name}</span>
        <span className="text-body-md text-fg-secondary">
          {howItIsSold(item.list_item)}
        </span>
        {item.published_at ? null : <Badge variant="closed">Draft</Badge>}
      </span>
      <EllipsisVertical aria-hidden className="size-5 shrink-0" />
    </button>
  );
}
