"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CARD } from "@/components/card";
import { Button } from "@/components/ui/button";
import { Chip, ChipGroup } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { Sheet, SheetButtons } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import type { Category, SizeList } from "@/lib/shop/catalogue";
import {
  checkDraft,
  emptyDraft,
  type Draft,
  type NewItem,
} from "@/lib/shop/new-item";
import type { Photo } from "@/lib/shop/photos";
import { describeError } from "@/lib/supabase/describe-error";
import { cn } from "@/lib/utils";
import { CustomSizes } from "./custom-sizes";
import { PhotoPicker } from "./photo-picker";
import { InStockSwitch, PriceFields, SizePrices, WeightPrices } from "./prices";

const MAX_PHOTOS = 5;

const modes = [
  { value: "none", label: "No" },
  { value: "size", label: "Sizes" },
  { value: "weight", label: "Sold by weight" },
] as const;

type ItemFormProps = {
  shopId: string;
  /** The categories from the top down to where the item goes. */
  path: Category[];
  sizeLists: { main: SizeList[]; more: SizeList[] };
  /** Why it can't be a category, or can't be a product, in this place. */
  notHere: { category?: string; product?: string };
  /** What is filled in at the start. Nothing for a new item. */
  start?: { draft: Draft; photos: Photo[] };
  /** For an item that exists already. Its stock has its own switches in the list. */
  editing?: boolean;
  /** For an item from Ezyo's list, which may not have a photo yet. */
  photoIsOptional?: boolean;
  /** Saves the item and leaves the form. It throws what the seller should read. */
  onSave: (item: NewItem, photos: Photo[]) => Promise<void>;
};

/** Give it a new key for every item, because it is filled in only once. */
export function ItemForm({
  shopId,
  path,
  sizeLists,
  notHere,
  start,
  editing = false,
  photoIsOptional = false,
  onSave,
}: ItemFormProps) {
  const [draft, setDraft] = useState(start?.draft ?? emptyDraft);
  const [photos, setPhotos] = useState<Photo[]>(start?.photos ?? []);
  const [failedChecks, setFailedChecks] = useState(0);
  const [failure, setFailure] = useState<string>();
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [addingSizes, setAddingSizes] = useState(false);
  const [savingSizes, setSavingSizes] = useState(false);
  const [newListId, setNewListId] = useState(() => crypto.randomUUID());
  const [customLists, setCustomLists] = useState<SizeList[]>([]);
  const form = useRef<HTMLFormElement>(null);

  const isCategory = notHere.product
    ? true
    : notHere.category
      ? false
      : draft.isCategory;
  const photosInUse = photos.slice(0, isCategory ? 1 : MAX_PHOTOS);
  const checked = checkDraft(
    { ...draft, isCategory },
    photoIsOptional ? 1 : photosInUse.length,
  );
  // Stay quiet until the first try. After that, messages go as soon as they are fixed.
  const problems = (failedChecks > 0 && checked.problems) || {};
  // A list made in this form comes with sizeLists too, once the page loads them again.
  const newLists = customLists.filter(
    (made) => !sizeLists.main.some((list) => list.id === made.id),
  );
  const lists = {
    main: [...sizeLists.main, ...newLists],
    more: sizeLists.more,
  };

  useEffect(() => {
    if (failedChecks === 0) return;
    form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [failedChecks]);

  function change(part: Partial<Draft> | ((old: Draft) => Partial<Draft>)) {
    setDraft((old) => ({
      ...old,
      ...(typeof part === "function" ? part(old) : part),
    }));
  }

  function addSizes() {
    // Keep the id until its list is there: an earlier try may be saved, but its answer lost.
    if (lists.main.some((list) => list.id === newListId)) {
      setNewListId(crypto.randomUUID());
    }
    setAddingSizes(true);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setFailure(undefined);
    if (!checked.item) setFailedChecks((count) => count + 1);
    // R5: a product that becomes a category loses its prices.
    else if (editing && isCategory && !start?.draft.isCategory) setAsking(true);
    else void save(checked.item);
  }

  async function save(item: NewItem) {
    setAsking(false);
    setSaving(true);
    try {
      await onSave(item, photosInUse);
    } catch (reason) {
      const { message, unexpected } = describeError(reason);
      if (unexpected) Sentry.captureException(reason);
      setFailure(message);
      setSaving(false);
    }
  }

  return (
    <>
      <form
        ref={form}
        noValidate
        onSubmit={submit}
        className="flex flex-col gap-4 p-4"
      >
        <p className="text-body-md text-fg-secondary">
          {path.length > 0
            ? `In ${path.map((category) => category.name).join(" › ")}`
            : "At the top level of your products"}
        </p>
        <div className={cn(CARD, "flex flex-col gap-6")}>
          <Input
            label="Name"
            name="name"
            autoComplete="off"
            maxLength={80}
            value={draft.name}
            onChange={(event) => change({ name: event.target.value })}
            error={problems.name}
          />
          <Switch
            label="Mark as category?"
            hint={
              notHere.category ??
              notHere.product ??
              "A category holds other items, such as Vegetables."
            }
            checked={isCategory}
            disabled={Boolean(notHere.category ?? notHere.product)}
            onChange={(event) => change({ isCategory: event.target.checked })}
          />
          <PhotoPicker
            label={
              isCategory ? "Photo, optional" : `Photos, up to ${MAX_PHOTOS}`
            }
            max={isCategory ? 1 : MAX_PHOTOS}
            photos={photosInUse}
            error={problems.photos}
            onAdd={(added) =>
              setPhotos((old) => [...old, ...added].slice(0, MAX_PHOTOS))
            }
            onRemove={(id) =>
              setPhotos((old) =>
                isCategory ? [] : old.filter((photo) => photo.id !== id),
              )
            }
          />
        </div>

        {isCategory ? null : (
          <div className={cn(CARD, "flex flex-col gap-6")}>
            <Input
              label="Brand, optional"
              name="brand"
              autoComplete="off"
              maxLength={40}
              value={draft.brand}
              onChange={(event) => change({ brand: event.target.value })}
            />
            <ChipGroup label="Does this product come in sizes?">
              {modes.map(({ value, label }) => (
                <Chip
                  key={value}
                  type="radio"
                  name="mode"
                  checked={draft.mode === value}
                  onChange={() => change({ mode: value })}
                >
                  {label}
                </Chip>
              ))}
            </ChipGroup>
            {draft.mode === "weight" ? (
              <WeightPrices draft={draft} problems={problems} change={change} />
            ) : (
              <Input
                label="Unit, such as piece or pack"
                name="unit"
                autoComplete="off"
                maxLength={20}
                value={draft.unit}
                onChange={(event) => change({ unit: event.target.value })}
                error={problems.unit}
              />
            )}
            {draft.mode === "none" ? (
              <PriceFields draft={draft} problems={problems} change={change} />
            ) : null}
            {draft.mode === "size" ? (
              <SizePrices
                lists={lists}
                onCustom={addSizes}
                savingCustom={savingSizes}
                draft={draft}
                problems={problems}
                change={change}
                showStock={!editing}
              />
            ) : editing ? null : (
              <InStockSwitch draft={draft} change={change} />
            )}
          </div>
        )}

        <div className="flex flex-col gap-3">
          {failure ? (
            <p role="alert" className="text-body-md text-error">
              {failure}
            </p>
          ) : null}
          <Button type="submit" size="xl" loading={saving}>
            {editing ? "Save" : isCategory ? "Add category" : "Add product"}
          </Button>
        </div>

        {asking && checked.item ? (
          <Sheet
            title={`Make ${checked.item.name} a category?`}
            onClose={() => setAsking(false)}
          >
            <p className="text-body-md text-fg-secondary">
              Its prices, sizes, stock and other photos are deleted. This
              can&apos;t be undone.
            </p>
            <SheetButtons>
              <Button variant="secondary" onClick={() => setAsking(false)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={() => void save(checked.item)}
              >
                Make it a category
              </Button>
            </SheetButtons>
          </Sheet>
        ) : null}
      </form>
      {/* It has a form of its own, which can't be inside this one. */}
      {addingSizes ? (
        <CustomSizes
          id={newListId}
          shopId={shopId}
          lists={[...lists.main, ...lists.more]}
          onSaving={setSavingSizes}
          onSaved={(list) => {
            setCustomLists((old) => [...old, list]);
            // While this was saving, the seller may have closed the sheet and picked another.
            change(({ sizeListId }) =>
              sizeListId === draft.sizeListId
                ? { sizeListId: list.id, ticked: list.values }
                : {},
            );
            setAddingSizes(false);
          }}
          onClose={() => setAddingSizes(false)}
        />
      ) : null}
    </>
  );
}
