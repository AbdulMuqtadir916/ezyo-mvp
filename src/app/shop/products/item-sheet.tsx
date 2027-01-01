"use client";

import {
  Copy,
  Eye,
  EyeOff,
  Folder,
  FolderInput,
  LoaderCircle,
  PackageCheck,
  PackageX,
  Pencil,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { Sheet, SheetButtons } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { photosOf, type Item, type ProductDetails } from "@/lib/shop/catalogue";
import {
  deleteItem,
  loadMoveTargets,
  moveItem,
  setHidden,
  setStock,
  type MoveTarget,
} from "@/lib/shop/manage";
import type { MyShop } from "@/lib/shop/my-shop";
import { deleteUnusedPhotos } from "@/lib/shop/photos";
import { cn } from "@/lib/utils";
import { useChange } from "@/lib/use-change";
import { useLoad } from "@/lib/use-load";
import { copyItemHref, editItemHref } from "./links";

type ItemSheetProps = {
  shop: MyShop;
  item: Item;
  /** What was tapped. On a wide screen the menu opens next to it. */
  button: Element;
  /** A category with items inside can't be deleted (R7). */
  holdsItems: boolean;
  onClose: () => void;
  /** After every try, also one that failed: someone else may have changed the item. */
  onChanged: () => void;
};

type View = "actions" | "stock" | "move" | "delete";

/** What can be done with one item of the list. */
export function ItemSheet({
  shop,
  item,
  button,
  holdsItems,
  onClose,
  onChanged,
}: ItemSheetProps) {
  const showToast = useToast();
  const { running, failure, run } = useChange();
  const [view, setView] = useState<View>("actions");
  const product = item.product_details;
  const inSizes = product?.variant_mode === "size";

  async function finish(
    name: string,
    change: () => Promise<unknown>,
    done: string,
  ) {
    const saved = await run(name, change);
    onChanged();
    if (!saved) return;
    showToast(done);
    onClose();
  }

  const toggleHidden = () =>
    finish(
      "hide",
      () => setHidden(item.id, !item.is_hidden),
      item.is_hidden
        ? `${item.name} is no longer hidden`
        : `${item.name} is hidden from customers`,
    );
  const titles: Record<View, string> = {
    actions: item.name,
    stock: `Stock of ${item.name}`,
    move: `Move ${item.name} to`,
    delete: `Delete ${item.name}?`,
  };

  return (
    <Sheet
      title={titles[view]}
      beside={view === "actions" ? button : undefined}
      onClose={onClose}
    >
      {failure ? (
        <p role="alert" className="text-body-md text-error">
          {failure}
        </p>
      ) : null}

      {view === "actions" ? (
        <ul>
          {shop.can("catalogue.edit") ? (
            <Action icon={Pencil} href={editItemHref(item.id)}>
              Edit
            </Action>
          ) : null}
          {product && shop.can("stock.edit") ? (
            inSizes ? (
              <Action icon={PackageCheck} onClick={() => setView("stock")}>
                Stock of each size
              </Action>
            ) : (
              <Action
                icon={product.in_stock ? PackageX : PackageCheck}
                busy={running === "stock"}
                onClick={() =>
                  void finish(
                    "stock",
                    () => setStock(item.id, !product.in_stock),
                    `${item.name} is ${product.in_stock ? "out of stock" : "back in stock"}`,
                  )
                }
              >
                {product.in_stock ? "Out of stock" : "Back in stock"}
              </Action>
            )
          ) : null}
          {shop.can("catalogue.edit") ? (
            <>
              <Action
                icon={item.is_hidden ? Eye : EyeOff}
                busy={running === "hide"}
                onClick={() => void toggleHidden()}
              >
                {item.is_hidden ? "Unhide" : "Hide"}
              </Action>
              <Action icon={FolderInput} onClick={() => setView("move")}>
                Move
              </Action>
              {product ? (
                <Action icon={Copy} href={copyItemHref(item)}>
                  Duplicate
                </Action>
              ) : null}
              <Action
                icon={Trash2}
                iconClassName="text-error"
                onClick={() => setView("delete")}
              >
                Delete
              </Action>
            </>
          ) : null}
        </ul>
      ) : null}

      {view === "stock" && product ? (
        <SizeStock id={item.id} product={product} onChanged={onChanged} />
      ) : null}

      {view === "move" ? (
        <MoveTargets
          id={item.id}
          running={running}
          onPick={(parentId, place) =>
            void finish(
              parentId ?? "top",
              () => moveItem(item.id, parentId),
              `${item.name} moved to ${place}`,
            )
          }
        />
      ) : null}

      {view === "delete" ? (
        <>
          <p className="text-body-md text-fg-secondary">
            {holdsItems
              ? "Move or delete its items, or hide the category."
              : product
                ? "This can't be undone. Past orders keep its name and price."
                : "This can't be undone."}
          </p>
          <SheetButtons>
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            {!holdsItems ? (
              <Button
                variant="destructive"
                loading={running === "delete"}
                onClick={() =>
                  void finish(
                    "delete",
                    async () => {
                      await deleteItem(item.id);
                      void deleteUnusedPhotos(photosOf(item));
                    },
                    `${item.name} deleted`,
                  )
                }
              >
                Delete
              </Button>
            ) : !item.is_hidden ? (
              <Button
                loading={running === "hide"}
                onClick={() => void toggleHidden()}
              >
                Hide the category
              </Button>
            ) : null}
          </SheetButtons>
        </>
      ) : null}
    </Sheet>
  );
}

type ActionProps = {
  icon: LucideIcon;
  iconClassName?: string;
  busy?: boolean;
  children: string;
} & (
  | { href: string; onClick?: undefined }
  | { href?: undefined; onClick: () => void }
);

/** A row of the menu. */
export function Action({
  icon,
  iconClassName,
  busy = false,
  children,
  href,
  onClick,
}: ActionProps) {
  const Icon = busy ? LoaderCircle : icon;
  const look =
    "flex min-h-13 w-full items-center gap-4 rounded-md py-2 text-left text-body-lg outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 active:bg-surface-1";
  const content = (
    <>
      <Icon
        aria-hidden
        className={cn("size-6 shrink-0", iconClassName, busy && "animate-spin")}
      />
      {children}
    </>
  );

  return (
    <li>
      {href === undefined ? (
        <button
          type="button"
          aria-busy={busy || undefined}
          onClick={onClick}
          className={look}
        >
          {content}
        </button>
      ) : (
        <Link href={href} className={look}>
          {content}
        </Link>
      )}
    </li>
  );
}

type SizeStockProps = {
  id: string;
  product: ProductDetails;
  onChanged: () => void;
};

/** Switches for a product in sizes: the whole product, and each size. */
function SizeStock({ id, product, onChanged }: SizeStockProps) {
  const [inStock, setInStock] = useState(product.in_stock);

  return (
    <div>
      <StockSwitch
        label="In stock"
        hint="Switch it off when every size has run out."
        start={product.in_stock}
        save={(next) => setStock(id, next)}
        onShown={setInStock}
        onChanged={onChanged}
      />
      <ul className="mt-3 border-t border-line pt-1">
        {product.size_variant.map((size) => (
          <li key={size.id}>
            <StockSwitch
              label={size.label}
              disabled={!inStock}
              start={size.in_stock}
              save={(next) => setStock(id, next, size.id)}
              onChanged={onChanged}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

type StockSwitchProps = {
  label: string;
  hint?: string;
  disabled?: boolean;
  start: boolean;
  save: (inStock: boolean) => Promise<unknown>;
  /** What the switch shows from now on. */
  onShown?: (inStock: boolean) => void;
  onChanged: () => void;
};

/** Saves by itself, so nobody has to wait before switching the next size. */
function StockSwitch({
  start,
  save,
  onShown,
  onChanged,
  ...props
}: StockSwitchProps) {
  const { running, failure, run } = useChange();
  const [checked, setChecked] = useState(start);

  function show(inStock: boolean) {
    setChecked(inStock);
    onShown?.(inStock);
  }
  // It moves at once, and moves back when saving failed.
  async function change(inStock: boolean) {
    if (running) return;
    show(inStock);
    if (!(await run("stock", () => save(inStock)))) show(!inStock);
    onChanged();
  }

  return (
    <>
      <Switch
        {...props}
        checked={checked}
        onChange={(event) => void change(event.target.checked)}
      />
      {failure ? (
        <p role="alert" className="text-label-sm text-error">
          {failure}
        </p>
      ) : null}
    </>
  );
}

type MoveTargetsProps = {
  id: string;
  running?: string;
  load?: (id: string) => Promise<MoveTarget[]>;
  onPick: (parentId: string | null, place: string) => void;
};

export function MoveTargets({
  id,
  running,
  load = loadMoveTargets,
  onPick,
}: MoveTargetsProps) {
  const targets = useLoad(id, () => load(id));

  if (targets.status === "loading") {
    return (
      <div aria-busy className="flex flex-col gap-1">
        <p role="status" className="sr-only">
          Loading
        </p>
        <Skeleton className="h-13 rounded-md" />
        <Skeleton className="h-13 rounded-md" />
      </div>
    );
  }
  if (targets.status === "error") {
    return (
      <>
        <p role="alert" className="text-body-md text-fg-secondary">
          We could not load the places. Check your internet connection and try
          again.
        </p>
        <Button onClick={targets.reload}>Try again</Button>
      </>
    );
  }
  if (targets.data.length === 0) {
    return (
      <p className="text-body-md text-fg-secondary">
        There is no other place for this item yet. Add a category first.
      </p>
    );
  }
  return (
    <ul>
      {targets.data.map((target) => {
        const place = target.id ? target.path.join(" › ") : "the top level";
        return (
          <Action
            key={target.id ?? "top"}
            icon={Folder}
            busy={running === (target.id ?? "top")}
            onClick={() => onPick(target.id, target.path.at(-1) ?? place)}
          >
            {target.id ? place : "Top level"}
          </Action>
        );
      })}
    </ul>
  );
}
