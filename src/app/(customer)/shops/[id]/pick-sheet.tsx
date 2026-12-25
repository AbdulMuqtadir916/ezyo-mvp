"use client";

import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import type { CartLine } from "@/lib/customer/cart";
import { formatPaise } from "@/lib/money";
import type { ProductDetails } from "@/lib/shop/catalogue";
import { photoUrl } from "@/lib/shop/photos";
import { ChoiceChips, ChoiceStepper, useChoice, WeightNote } from "./choice";

type PickSheetProps = {
  productId: string;
  name: string;
  product: ProductDetails;
  /** The lines of this product that are in the cart already. */
  lines: CartLine[];
  onPick: (line: CartLine) => void;
  onClose: () => void;
};

/** The quick way to choose a size or a weight, from a card in a list. */
export function PickSheet({
  productId,
  name,
  product,
  lines,
  onPick,
  onClose,
}: PickSheetProps) {
  const choice = useChoice(product, lines);
  const { size, amount, inCart, total } = choice;
  const weights = product.weight_config;
  const pick = (picked: number) => {
    onPick({
      productId,
      sizeId: size?.id ?? null,
      mode: product.variant_mode,
      amount: picked,
    });
    onClose();
  };

  return (
    <Sheet title={name} onClose={onClose}>
      <ChoiceChips product={product} choice={choice} />
      {choice.isComplete ? (
        <>
          <div className="flex items-center gap-3">
            {size?.image_url ? (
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
              {size ? formatPaise(size.selling_price) : null}
              {size && size.mrp > size.selling_price ? (
                <span className="ml-2 text-body-md text-fg-secondary">
                  MRP <s>{formatPaise(size.mrp)}</s>
                </span>
              ) : null}
              {weights
                ? `${formatPaise(weights.price_per_unit)} / ${weights.unit}`
                : null}
            </p>
            <ChoiceStepper name={name} product={product} choice={choice} />
          </div>
          {weights ? <WeightNote /> : null}
          <Button onClick={() => pick(amount)}>
            {inCart === undefined ? "Add to cart" : "Update cart"} ·{" "}
            {formatPaise(total)}
          </Button>
          {inCart === undefined ? null : (
            <Button variant="tertiary" onClick={() => pick(0)}>
              Remove from cart
            </Button>
          )}
        </>
      ) : (
        <Button disabled>Choose a size</Button>
      )}
    </Sheet>
  );
}
