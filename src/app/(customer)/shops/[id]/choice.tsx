"use client";

import { useId, useState } from "react";
import { Chip, ChipGroup } from "@/components/ui/chip";
import { Stepper } from "@/components/ui/stepper";
import { MOST_OF_ONE, type CartLine } from "@/lib/customer/cart";
import {
  commonWeights,
  lastStep,
  stepOf,
  weightAt,
  weightPrice,
} from "@/lib/customer/weight";
import type { ProductDetails, Size } from "@/lib/shop/catalogue";

const PIECES = { min_qty: 1, max_qty: MOST_OF_ONE, step: 1 };

export type Choice = ReturnType<typeof useChoice>;

/**
 * What the customer is about to put in the cart: which size, and how many or how much.
 * lines are the ones of this product that are in the cart already. startWith is the size
 * to show first.
 */
export function useChoice(
  product: ProductDetails,
  lines: CartLine[],
  startWith: string | null = null,
) {
  const range = product.weight_config ?? PIECES;
  const available = product.size_variant.filter((one) => one.in_stock);
  const [pickedId, setPickedId] = useState<string | null>(null);
  // Null follows the cart, which can change on another page.
  const [pickedStep, setPickedStep] = useState<number | null>(null);

  const sizeId =
    pickedId ?? startWith ?? (available.length === 1 ? available[0].id : null);
  // The shop can take a size away while this is open.
  const size = available.find((one) => one.id === sizeId);
  const inCart = lines.find(
    (line) => line.sizeId === (size?.id ?? null),
  )?.amount;
  // The shop may have changed its steps since this went into the cart.
  const step = pickedStep ?? stepOf(range, inCart ?? range.min_qty) ?? 0;
  const amount = weightAt(range, step);
  const price =
    size?.selling_price ??
    product.weight_config?.price_per_unit ??
    product.selling_price ??
    0;

  return {
    size,
    amount,
    /** The amount of this in the cart, if any. */
    inCart,
    /** False until a size is chosen. */
    isComplete: product.variant_mode !== "size" || size !== undefined,
    /** In paise. */
    total: weightPrice(price, amount),
    pickSize: (id: string) => {
      setPickedId(id);
      setPickedStep(null);
    },
    pickWeight: (weight: number) => setPickedStep(stepOf(range, weight)),
    followCart: () => setPickedStep(null),
    onLess: step > 0 ? () => setPickedStep(step - 1) : undefined,
    onMore: step < lastStep(range) ? () => setPickedStep(step + 1) : undefined,
  };
}

type ChipsProps = {
  product: ProductDetails;
  choice: Choice;
  onSize?: (size: Size) => void;
};

/** The sizes, or the usual weights. Nothing for a product that is only counted. */
export function ChoiceChips({ product, choice, onSize }: ChipsProps) {
  // Next.js keeps the last pages, and buttons with one name are one group.
  const name = useId();

  if (product.weight_config) {
    const { unit } = product.weight_config;
    const common = commonWeights(product.weight_config);
    if (common.length < 2) return null;
    return (
      <ChipGroup label="How much?">
        {common.map((weight) => (
          <Chip
            key={weight}
            type="radio"
            name={name}
            checked={weight === choice.amount}
            onChange={() => choice.pickWeight(weight)}
          >
            {weight} {unit}
          </Chip>
        ))}
      </ChipGroup>
    );
  }
  if (product.variant_mode !== "size") return null;
  return (
    <ChipGroup label="Size">
      {product.size_variant.map((size) => (
        <Chip
          key={size.id}
          type="radio"
          name={name}
          checked={size.id === choice.size?.id}
          disabled={!size.in_stock}
          onChange={() => {
            choice.pickSize(size.id);
            onSize?.(size);
          }}
        >
          {size.label}
          {size.in_stock ? null : (
            <span className="sr-only">, out of stock</span>
          )}
        </Chip>
      ))}
    </ChipGroup>
  );
}

type StepperProps = { name: string; product: ProductDetails; choice: Choice };

/** How many, or the exact weight. */
export function ChoiceStepper({ name, product, choice }: StepperProps) {
  const { size, amount, onLess, onMore } = choice;
  return (
    <Stepper
      label={size ? `${name}, ${size.label}` : name}
      value={
        product.weight_config ? (
          <span className="inline-block min-w-16">
            {amount} {product.weight_config.unit}
          </span>
        ) : (
          amount
        )
      }
      onLess={onLess}
      onMore={onMore}
    />
  );
}

export function WeightNote() {
  return (
    <p className="text-body-sm text-fg-secondary">
      The price is estimated. The final weight can be up to 10% more or less,
      and you pay for what you get.
    </p>
  );
}
