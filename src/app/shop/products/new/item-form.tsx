"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Chip, ChipGroup } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { whyNotHere, type Category, type SizeList } from "@/lib/shop/catalogue";
import {
  checkDraft,
  emptyDraft,
  newItemSaver,
  type Draft,
} from "@/lib/shop/new-item";
import type { Photo } from "@/lib/shop/photos";
import { describeError } from "@/lib/supabase/describe-error";
import { PhotoPicker } from "../photo-picker";
import {
  InStockSwitch,
  PriceFields,
  SizePrices,
  WeightPrices,
} from "../prices";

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
  onSaved: (item: { id: string; name: string; changesLost: boolean }) => void;
};

/** Give it a new key for every item: the form and its id are for one item only. */
export function ItemForm({ shopId, path, sizeLists, onSaved }: ItemFormProps) {
  const parent = path.at(-1);
  const [saveItem] = useState(() =>
    newItemSaver({
      shopId,
      parentId: parent?.id ?? null,
      newId: crypto.randomUUID(),
    }),
  );
  const [draft, setDraft] = useState(emptyDraft);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [failedChecks, setFailedChecks] = useState(0);
  const [failure, setFailure] = useState<string>();
  const [saving, setSaving] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  const notHere = whyNotHere(parent);
  const isCategory = notHere.product
    ? true
    : notHere.category
      ? false
      : draft.isCategory;
  const photosInUse = photos.slice(0, isCategory ? 1 : MAX_PHOTOS);
  const checked = checkDraft({ ...draft, isCategory }, photosInUse.length);
  // Stay quiet until the first try. After that, messages go as soon as they are fixed.
  const problems = (failedChecks > 0 && checked.problems) || {};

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

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setFailure(undefined);
    if (!checked.item) {
      setFailedChecks((count) => count + 1);
      return;
    }
    setSaving(true);
    try {
      onSaved(await saveItem(checked.item, photosInUse));
    } catch (reason) {
      const { message, unexpected } = describeError(reason);
      if (unexpected) Sentry.captureException(reason);
      setFailure(message);
      setSaving(false);
    }
  }

  return (
    <form
      ref={form}
      noValidate
      onSubmit={(event) => void save(event)}
      className="flex flex-col gap-6 p-4"
    >
      <p className="text-body-md text-fg-secondary">
        {parent
          ? `In ${path.map((category) => category.name).join(" › ")}`
          : "At the top level of your products"}
      </p>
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
        label={isCategory ? "Photo, optional" : `Photos, up to ${MAX_PHOTOS}`}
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

      {isCategory ? null : (
        <>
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
              lists={sizeLists}
              draft={draft}
              problems={problems}
              change={change}
            />
          ) : (
            <InStockSwitch draft={draft} change={change} />
          )}
        </>
      )}

      <div className="flex flex-col gap-3">
        {failure ? (
          <p role="alert" className="text-body-md text-error">
            {failure}
          </p>
        ) : null}
        <Button type="submit" size="xl" loading={saving}>
          {isCategory ? "Add category" : "Add product"}
        </Button>
      </div>
    </form>
  );
}
