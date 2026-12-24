"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Chip, ChipGroup } from "@/components/ui/chip";
import { Sheet } from "@/components/ui/sheet";
import { Stepper } from "@/components/ui/stepper";
import type { ShopItem } from "@/lib/customer/browse";
import { MOST_OF_ONE, type CartLine } from "@/lib/customer/cart";
import {
  commonWeights,
  lastStep,
  stepOf,
  weightAt,
  weightPrice,
} from "@/lib/customer/weight";
import { formatPaise } from "@/lib/money";
import type { ProductDetails, Size } from "@/lib/shop/catalogue";
import { photoUrl } from "@/lib/shop/photos";

type PickSheetProps = {
  item: ShopItem;
  /** The lines of this product that are in the cart already. */
  lines: CartLine[];
  onPick: (line: CartLine) => void;
  onClose: () => void;
};

export function PickSheet({ item, lines, onPick, onClose }: PickSheetProps) {
  const product = item.product_details;
  const pick = (sizeId: string | null, amount: number) => {
    const mode = sizeId === null ? "weight" : "size";
    onPick({ productId: item.id, sizeId, mode, amount });
    onClose();
  };

  return (
    <Sheet title={item.name} onClose={onClose}>
      {product?.weight_config ? (
        <WeightPicker
          name={item.name}
          weights={product.weight_config}
          inCart={lines[0]?.amount}
          onPick={(weight) => pick(null, weight)}
        />
      ) : product ? (
        <SizePicker
          name={item.name}
          sizes={product.size_variant}
          lines={lines}
          onPick={pick}
        />
      ) : null}
    </Sheet>
  );
}

type SizePickerProps = {
  name: string;
  sizes: Size[];
  lines: CartLine[];
  onPick: (sizeId: string, count: number) => void;
};

function SizePicker({ name, sizes, lines, onPick }: SizePickerProps) {
  const inCart = (id: string) =>
    lines.find((line) => line.sizeId === id)?.amount;
  const available = sizes.filter((size) => size.in_stock);
  const [sizeId, setSizeId] = useState(
    available.length === 1 ? available[0].id : null,
  );
  const [count, setCount] = useState((sizeId && inCart(sizeId)) || 1);
  // The shop can take a size away while the sheet is open.
  const size = available.find((one) => one.id === sizeId);

  return (
    <>
      <ChipGroup label="Size">
        {sizes.map((one) => (
          <Chip
            key={one.id}
            type="radio"
            name="size"
            checked={one.id === size?.id}
            disabled={!one.in_stock}
            onChange={() => {
              setSizeId(one.id);
              setCount(inCart(one.id) ?? 1);
            }}
          >
            {one.label}
            {one.in_stock ? null : (
              <span className="sr-only">, out of stock</span>
            )}
          </Chip>
        ))}
      </ChipGroup>
      {size ? (
        <>
          <div className="flex items-center gap-3">
            {size.image_url ? (
              <Image
                src={photoUrl(size.image_url)}
                alt=""
                width={72}
                height={72}
                unoptimized
                className="size-18 shrink-0 rounded-md object-cover"
              />
            ) : null}
            <p className="flex-1 text-heading-sm">
              {formatPaise(size.selling_price)}
              {size.mrp > size.selling_price ? (
                <span className="ml-2 text-body-md text-fg-secondary">
                  MRP <s>{formatPaise(size.mrp)}</s>
                </span>
              ) : null}
            </p>
            <Stepper
              label={`${name}, ${size.label}`}
              value={count}
              onLess={count > 1 ? () => setCount(count - 1) : undefined}
              onMore={
                count < MOST_OF_ONE ? () => setCount(count + 1) : undefined
              }
            />
          </div>
          <PickButtons
            inCart={inCart(size.id) !== undefined}
            price={size.selling_price * count}
            onPick={() => onPick(size.id, count)}
            onRemove={() => onPick(size.id, 0)}
          />
        </>
      ) : (
        <Button disabled>Choose a size</Button>
      )}
    </>
  );
}

type WeightPickerProps = {
  name: string;
  weights: NonNullable<ProductDetails["weight_config"]>;
  inCart?: number;
  onPick: (weight: number) => void;
};

function WeightPicker({ name, weights, inCart, onPick }: WeightPickerProps) {
  const { unit, price_per_unit } = weights;
  // The shop may have changed its steps since this went into the cart.
  const [step, setStep] = useState(
    (inCart !== undefined && stepOf(weights, inCart)) || 0,
  );
  const weight = weightAt(weights, step);
  const common = commonWeights(weights);

  return (
    <>
      {common.length > 1 ? (
        <ChipGroup label="How much?">
          {common.map((one) => (
            <Chip
              key={one}
              type="radio"
              name="weight"
              checked={one === weight}
              onChange={() => setStep(stepOf(weights, one) ?? 0)}
            >
              {one} {unit}
            </Chip>
          ))}
        </ChipGroup>
      ) : null}
      <div className="flex items-center justify-between gap-3">
        <p className="text-heading-sm">
          {formatPaise(price_per_unit)} / {unit}
        </p>
        <Stepper
          label={name}
          value={
            <span className="inline-block min-w-16">
              {weight} {unit}
            </span>
          }
          onLess={step > 0 ? () => setStep(step - 1) : undefined}
          onMore={
            step < lastStep(weights) ? () => setStep(step + 1) : undefined
          }
        />
      </div>
      <PickButtons
        inCart={inCart !== undefined}
        price={weightPrice(price_per_unit, weight)}
        onPick={() => onPick(weight)}
        onRemove={() => onPick(0)}
      >
        <p className="text-body-sm text-fg-secondary">
          The price is estimated. The final weight can be up to 10% more or
          less, and you pay for what you get.
        </p>
      </PickButtons>
    </>
  );
}

type PickButtonsProps = {
  inCart: boolean;
  price: number;
  onPick: () => void;
  onRemove: () => void;
  children?: ReactNode;
};

function PickButtons(props: PickButtonsProps) {
  const { inCart, price, onPick, onRemove, children } = props;
  return (
    <>
      {children}
      <Button onClick={onPick}>
        {inCart ? "Update cart" : "Add to cart"} · {formatPaise(price)}
      </Button>
      {inCart ? (
        <Button variant="tertiary" onClick={onRemove}>
          Remove from cart
        </Button>
      ) : null}
    </>
  );
}
