import { readPhone, writePhone } from "@/lib/phone-storage";
import type { Fulfilment } from "@/lib/shop/orders";
import { getSupabase } from "@/lib/supabase/client";
import { isId } from "./browse";
import type { CartLine } from "./cart";
import { toCart, type PaymentMethod } from "./quote";

type NewOrder = {
  shopId: string;
  addressId: string;
  lines: CartLine[];
  method: PaymentMethod;
  fulfilment: Fulfilment;
  /** What the customer saw, in paise. The database refuses the order when it is not right. */
  total: number;
};

/** Kept while we do not know if an order arrived. The same key never makes a second one. */
type Attempt = { key: string; sent: Sent };
type Sent = Pick<NewOrder, "addressId" | "lines" | "method" | "fulfilment">;

type Placed = {
  id: string;
  /** An earlier try did arrive, so changes made since then are not in the order. */
  changesLost: boolean;
};

const storageKey = (shopId: string) => `ezyo.order-attempt.${shopId}`;
const isSame = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

export async function placeOrder(order: NewOrder): Promise<Placed> {
  const { shopId, addressId, lines, method, fulfilment, total } = order;
  const sent = { addressId, lines, method, fulfilment };
  const attempt = readAttempt(shopId) ?? { key: crypto.randomUUID(), sent };
  writePhone(storageKey(shopId), JSON.stringify(attempt));
  try {
    const { data } = await getSupabase()
      .rpc("place_order", {
        idempotency_key: attempt.key,
        shop_id: shopId,
        address_id: addressId,
        cart: toCart(lines),
        payment_method: method,
        seen_total: total,
        fulfilment,
      })
      .throwOnError();
    const { id, is_new } = data as { id: string; is_new: boolean };
    forgetAttempt(shopId);
    return { id, changesLost: !is_new && !isSame(attempt.sent, sent) };
  } catch (error) {
    // The database said no, so there is no order with this key. Any other error could
    // also mean that only the answer got lost.
    const { code } = Object(error) as { code?: unknown };
    if (code === "PT422" || code === "PT404") {
      forgetAttempt(shopId);
    }
    throw error;
  }
}

/**
 * The order of an earlier try whose answer got lost, for example when the app was closed.
 * Call forgetAttempt once the customer sees it.
 */
export async function findLostOrder(
  shopId: string,
): Promise<{ id: string; sent: Sent } | null> {
  const attempt = readAttempt(shopId);
  if (!attempt) return null;
  const { data } = await getSupabase()
    .from("order")
    .select("id")
    .eq("idempotency_key", attempt.key)
    .maybeSingle()
    .throwOnError();
  return data && { id: (data as { id: string }).id, sent: attempt.sent };
}

export function isSameCart(
  sent: Sent,
  addressId: string | null,
  lines: CartLine[],
) {
  return sent.addressId === addressId && isSame(sent.lines, lines);
}

export function forgetAttempt(shopId: string) {
  writePhone(storageKey(shopId), null);
}

/** Null when there is none, or when the saved text is damaged. */
function readAttempt(shopId: string): Attempt | null {
  try {
    const saved: unknown = JSON.parse(readPhone(storageKey(shopId)) ?? "null");
    const { key, sent } = Object(saved) as Partial<Attempt>;
    return isId(key ?? "") && sent ? { key: key!, sent } : null;
  } catch {
    return null;
  }
}
