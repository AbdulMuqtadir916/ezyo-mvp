"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Chip, ChipGroup } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import type { SizeList } from "@/lib/shop/catalogue";
import {
  rowOf,
  weightChoices,
  type Draft,
  type Problems,
  type SizeRow,
} from "@/lib/shop/new-item";
import { PhotoPicker } from "./photo-picker";

/** Some fields, or a function of the old ones for changes that come later. */
type Change<T> = (part: Partial<T> | ((old: T) => Partial<T>)) => void;

type PricesProps = {
  draft: Draft;
  problems: Problems;
  change: Change<Draft>;
};

/** One price for the product, or for all its sizes. */
export function PriceFields({ draft, problems, change }: PricesProps) {
  return (
    <div className="grid grid-cols-2 items-start gap-3">
      <Input
        label="Selling price (₹)"
        inputMode="decimal"
        value={draft.price}
        onChange={(event) => change({ price: event.target.value })}
        error={problems.price}
      />
      <Input
        label="MRP (₹), optional"
        inputMode="decimal"
        value={draft.mrp}
        onChange={(event) => change({ mrp: event.target.value })}
        error={problems.mrp}
      />
    </div>
  );
}

export function InStockSwitch({
  draft,
  change,
}: Omit<PricesProps, "problems">) {
  return (
    <Switch
      label="In stock"
      checked={draft.inStock}
      onChange={(event) => change({ inStock: event.target.checked })}
    />
  );
}

type SizePricesProps = PricesProps & {
  /** "main" fits this kind of shop, "more" is everything else. */
  lists: { main: SizeList[]; more: SizeList[] };
  /** The seller wants sizes that are in none of the lists. */
  onCustom: () => void;
  /** Until the last list is saved, a new one would get the same id and replace it. */
  savingCustom: boolean;
  /** A switch for the stock of each size. */
  showStock: boolean;
};

/** Pick a list, tick the sizes, and give them their prices. */
export function SizePrices({
  lists,
  onCustom,
  savingCustom,
  draft,
  problems,
  change,
  showStock,
}: SizePricesProps) {
  const [showMore, setShowMore] = useState(
    lists.main.length === 0 ||
      lists.more.some((one) => one.id === draft.sizeListId),
  );
  const all = [...lists.main, ...lists.more];
  const list = all.find((one) => one.id === draft.sizeListId);

  function changeRow(label: string, part: Parameters<Change<SizeRow>>[0]) {
    change(({ rows }) => {
      const row = rowOf(rows, label);
      const next = typeof part === "function" ? part(row) : part;
      return { rows: { ...rows, [label]: { ...row, ...next } } };
    });
  }

  return (
    <>
      <ChipGroup label="Type of size" error={problems.sizeList}>
        {(showMore ? all : lists.main).map((one, index) => (
          <Chip
            key={one.id}
            type="radio"
            name="size-list"
            checked={one.id === draft.sizeListId}
            aria-invalid={index === 0 && problems.sizeList ? true : undefined}
            onChange={() =>
              change({
                sizeListId: one.id,
                ticked: one.values.length === 1 ? one.values : [],
              })
            }
          >
            {one.name}
          </Chip>
        ))}
        {showMore || lists.more.length === 0 ? null : (
          <Button
            variant="tertiary"
            size="sm"
            className="px-2"
            onClick={() => setShowMore(true)}
          >
            More types
          </Button>
        )}
        <Button
          variant="tertiary"
          size="sm"
          className="px-2"
          loading={savingCustom}
          onClick={onCustom}
        >
          <Plus aria-hidden />
          Custom
        </Button>
      </ChipGroup>

      {list ? (
        <ChipGroup label="Tick the sizes you sell" error={problems.ticked}>
          {list.values.map((label, index) => (
            <Chip
              key={label}
              type="checkbox"
              checked={draft.ticked.includes(label)}
              aria-invalid={index === 0 && problems.ticked ? true : undefined}
              onChange={(event) =>
                change({
                  ticked: list.values.filter((value) =>
                    value === label
                      ? event.target.checked
                      : draft.ticked.includes(value),
                  ),
                })
              }
            >
              {label}
            </Chip>
          ))}
        </ChipGroup>
      ) : null}

      {draft.ticked.length > 0 ? (
        <>
          <Switch
            label="Same price for all"
            hint={
              draft.samePrice
                ? "Fill in a size below only if its price is different."
                : undefined
            }
            checked={draft.samePrice}
            onChange={(event) => change({ samePrice: event.target.checked })}
          />
          {draft.samePrice ? (
            <PriceFields draft={draft} problems={problems} change={change} />
          ) : null}
          <ul className="flex flex-col gap-3">
            {draft.ticked.map((label) => (
              <li key={label}>
                <SizeFields
                  label={label}
                  row={rowOf(draft.rows, label)}
                  usual={draft.samePrice ? draft : undefined}
                  problems={problems}
                  change={(part) => changeRow(label, part)}
                  showStock={showStock}
                />
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </>
  );
}

type SizeFieldsProps = {
  label: string;
  row: SizeRow;
  /** The price for all sizes, shown where this size has none of its own. */
  usual?: { price: string; mrp: string };
  problems: Problems;
  change: Change<SizeRow>;
  showStock: boolean;
};

function SizeFields({
  label,
  row,
  usual,
  problems,
  change,
  showStock,
}: SizeFieldsProps) {
  return (
    <fieldset className="rounded-lg border border-line bg-surface-1 p-3">
      <legend className="sr-only">Size {label}</legend>
      <div className="flex items-center justify-between gap-3">
        <span aria-hidden className="text-heading-sm wrap-anywhere">
          {label}
        </span>
        {showStock ? (
          <Switch
            label="In stock"
            className="shrink-0"
            checked={row.inStock}
            onChange={(event) => change({ inStock: event.target.checked })}
          />
        ) : null}
      </div>
      <div className="mt-2 flex items-start gap-2">
        <div className="mt-6.5">
          <PhotoPicker
            compact
            label={`Photo of size ${label}, optional`}
            max={1}
            photos={row.photo ? [row.photo] : []}
            onAdd={([photo]) => {
              if (photo) change({ photo });
            }}
            onRemove={(id) =>
              change(({ photo }) => ({
                photo: photo?.id === id ? null : photo,
              }))
            }
          />
        </div>
        <div className="grid min-w-0 flex-1 grid-cols-2 items-start gap-2">
          <Input
            label="Price (₹)"
            inputMode="decimal"
            placeholder={usual?.price}
            value={row.price}
            onChange={(event) => change({ price: event.target.value })}
            error={problems[`price ${label}`]}
          />
          <Input
            label="MRP (₹)"
            inputMode="decimal"
            placeholder={usual?.mrp}
            value={row.mrp}
            onChange={(event) => change({ mrp: event.target.value })}
            error={problems[`mrp ${label}`]}
          />
        </div>
      </div>
    </fieldset>
  );
}

/** A price per kg or litre, and the amounts customers can pick. */
export function WeightPrices({ draft, problems, change }: PricesProps) {
  const choices = weightChoices(draft);

  return (
    <>
      <ChipGroup label="Unit">
        {(["kg", "litre"] as const).map((unit) => (
          <Chip
            key={unit}
            type="radio"
            name="weight-unit"
            checked={draft.weightUnit === unit}
            onChange={() => change({ weightUnit: unit })}
          >
            {unit}
          </Chip>
        ))}
      </ChipGroup>
      <Input
        label={`Price per ${draft.weightUnit} (₹)`}
        inputMode="decimal"
        value={draft.price}
        onChange={(event) => change({ price: event.target.value })}
        error={problems.price}
      />
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-3 items-start gap-3">
          <Input
            label={`Smallest (${draft.weightUnit})`}
            inputMode="decimal"
            placeholder="0.5"
            value={draft.min}
            onChange={(event) => change({ min: event.target.value })}
            error={problems.min}
          />
          <Input
            label={`Largest (${draft.weightUnit})`}
            inputMode="decimal"
            placeholder="5"
            value={draft.max}
            onChange={(event) => change({ max: event.target.value })}
            error={problems.max}
          />
          <Input
            label="In steps of"
            inputMode="decimal"
            value={draft.step}
            onChange={(event) => change({ step: event.target.value })}
            error={problems.step}
          />
        </div>
        {choices ? (
          <p className="text-body-sm text-fg-secondary">
            Customers can pick {choices}.
          </p>
        ) : null}
      </div>
    </>
  );
}
