import { useMemo, useSyncExternalStore } from "react";

/**
 * What the customer picked. There is no price in it: prices come from the database, and
 * the server works out the total.
 */
export type CartLine = {
  productId: string;
  /** Null when the product does not come in sizes. */
  sizeId: string | null;
  /** How many, or the weight in the unit of the product. */
  amount: number;
};

export const MOST_OF_ONE = 99;

const storageKey = (shopId: string) => `ezyo.cart.${shopId}`;
const listeners = new Set<() => void>();
// Only used when storage is blocked.
const memory = new Map<string, string>();

/** The cart of one shop. It stays on this phone until the order is placed. */
export function useCart(shopId: string) {
  const saved = useSyncExternalStore(
    subscribe,
    () => read(shopId),
    () => "",
  );
  const lines = useMemo(() => parseCart(saved), [saved]);
  return {
    lines,
    /** Replaces the line of this product and size. An amount of 0 takes it out. */
    setLine: (line: CartLine) =>
      write(shopId, withLine(parseCart(read(shopId)), line)),
  };
}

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
    typeof line.amount === "number" &&
    line.amount > 0
  );
}

function read(shopId: string): string {
  try {
    return localStorage.getItem(storageKey(shopId)) ?? "";
  } catch {
    return memory.get(shopId) ?? "";
  }
}

function write(shopId: string, lines: CartLine[]) {
  const text = JSON.stringify(lines);
  try {
    localStorage.setItem(storageKey(shopId), text);
  } catch {
    memory.set(shopId, text);
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // The same shop can be open in another tab.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}
