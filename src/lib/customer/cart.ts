import { useMemo, useSyncExternalStore } from "react";
import { readPhone, watchPhone, writePhone } from "@/lib/phone-storage";
import type { Item, ProductDetails } from "@/lib/shop/catalogue";
import type { Fulfilment } from "@/lib/shop/orders";

/**
 * What the customer picked. There is no price in it: prices come from the database, and
 * the server works out the total.
 */
export type CartLine = {
  productId: string;
  /** Null when the product does not come in sizes. */
  sizeId: string | null;
  /** How it was sold when it was picked: 3 pieces must not turn into 3 kg. */
  mode: ProductDetails["variant_mode"];
  /** How many, or the weight in the unit of the product. */
  amount: number;
};

export const MOST_OF_ONE = 99;

const storageKey = (shopId: string) => `ezyo.cart.${shopId}`;

/** The cart of one shop. It stays on this phone until the order is placed. */
export function useCart(shopId: string) {
  const saved = useSyncExternalStore(
    watchPhone,
    () => read(shopId),
    () => "",
  );
  const lines = useMemo(() => parseCart(saved), [saved]);
  return {
    lines,
    /** Replaces the line of this product and size. An amount of 0 takes it out. */
    setLine: (line: CartLine) =>
      saveCart(shopId, withLine(parseCart(read(shopId)), line)),
    clear: () => saveCart(shopId, []),
  };
}

const fulfilmentKey = (shopId: string) => `ezyo.fulfilment.${shopId}`;

export const readFulfilment = (shopId: string): Fulfilment =>
  readPhone(fulfilmentKey(shopId)) === "pickup" ? "pickup" : "delivery";

/** Kept with the cart, so that changing the address does not turn a pickup into a delivery. */
export function useFulfilment(shopId: string) {
  const fulfilment = useSyncExternalStore(
    watchPhone,
    () => readFulfilment(shopId),
    () => "delivery" as const,
  );
  return [
    fulfilment,
    (chosen: Fulfilment) => writePhone(fulfilmentKey(shopId), chosen),
  ] as const;
}

/** How many lines there are in the carts of these shops. Empty carts are left out. */
export function useCartCounts(shopIds: string[]) {
  const counts = useSyncExternalStore(
    watchPhone,
    () => shopIds.map((id) => parseCart(read(id)).length).join(),
    () => "",
  ).split(",");
  return shopIds
    .map((shopId, index) => ({ shopId, count: Number(counts[index] ?? 0) }))
    .filter(({ count }) => count > 0);
}

/** The lines of one product. The shop can sell it another way after it was picked. */
export const linesOf = (
  lines: CartLine[],
  { id, product_details }: Pick<Item, "id" | "product_details">,
) =>
  lines.filter(
    (line) =>
      line.productId === id && line.mode === product_details?.variant_mode,
  );

export function withLine(lines: CartLine[], line: CartLine): CartLine[] {
  const isSame = (one: CartLine) =>
    one.productId === line.productId && one.sizeId === line.sizeId;
  if (line.amount <= 0) return lines.filter((one) => !isSame(one));
  return lines.some(isSame)
    ? lines.map((one) => (isSame(one) ? line : one))
    : [...lines, line];
}

/** What was saved can be from an older version of the app, or be damaged. */
export function parseCart(saved: string): CartLine[] {
  try {
    const lines: unknown = JSON.parse(saved);
    return Array.isArray(lines) ? lines.filter(isLine) : [];
  } catch {
    return [];
  }
}

function isLine(value: unknown): value is CartLine {
  if (typeof value !== "object" || value === null) return false;
  const line = value as Record<string, unknown>;
  return (
    typeof line.productId === "string" &&
    (line.sizeId === null || typeof line.sizeId === "string") &&
    ["none", "size", "weight"].includes(line.mode as string) &&
    typeof line.amount === "number" &&
    line.amount > 0
  );
}

const read = (shopId: string) => readPhone(storageKey(shopId)) ?? "";

export const isCartEmpty = (shopId: string) =>
  parseCart(read(shopId)).length === 0;

export function saveCart(shopId: string, lines: CartLine[]) {
  writePhone(storageKey(shopId), JSON.stringify(lines));
  // The next cart starts as a delivery again.
  if (lines.length === 0) writePhone(fulfilmentKey(shopId), null);
}
