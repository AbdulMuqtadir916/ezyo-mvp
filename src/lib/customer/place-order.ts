import { readPhone, writePhone } from "@/lib/phone-storage";
import { getSupabase } from "@/lib/supabase/client";
import type { CartLine } from "./cart";
import { toCart, type PaymentMethod } from "./quote";

type NewOrder = {
  shopId: string;
  addressId: string;
  lines: CartLine[];
  method: PaymentMethod;
  /** What the customer saw, in paise. The database refuses the order when it is not right. */
  total: number;
};

/** Kept while we do not know if an order arrived. The same key never makes a second one. */
type Attempt = { key: string; sent: string };

type Placed = {
  id: string;
  /** An earlier try did arrive, so changes made since then are not in the order. */
  changesLost: boolean;
};

const storageKey = (shopId: string) => `ezyo.order-attempt.${shopId}`;
const contentsOf = ({ addressId, lines, method }: Omit<NewOrder, "total">) =>
  JSON.stringify([addressId, lines, method]);

export async function placeOrder(order: NewOrder): Promise<Placed> {
  const { shopId, addressId, lines, method, total } = order;
  const sent = contentsOf(order);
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
      })
      .throwOnError();
    const { id, is_new } = data as { id: string; is_new: boolean };
    writePhone(storageKey(shopId), null);
    return { id, changesLost: !is_new && attempt.sent !== sent };
  } catch (error) {
    // The database said no, so there is no order with this key. Any other error could
    // also mean that only the answer got lost.
    const { code } = Object(error) as { code?: unknown };
    if (code === "PT422" || code === "PT404") {
      writePhone(storageKey(shopId), null);
    }
    throw error;
  }
}

/** The order of an earlier try whose answer got lost, for example when the app was closed. */
export async function findLostOrder(
  shopId: string,
  lines: CartLine[],
): Promise<Placed | null> {
  const attempt = readAttempt(shopId);
  if (!attempt) return null;
  const { data } = await getSupabase()
    .from("order")
    .select("id")
    .eq("idempotency_key", attempt.key)
    .maybeSingle()
    .throwOnError();
  if (!data) return null;
  writePhone(storageKey(shopId), null);
  const [, sentLines] = JSON.parse(attempt.sent) as [string, CartLine[]];
  return {
    id: (data as { id: string }).id,
    changesLost: JSON.stringify(sentLines) !== JSON.stringify(lines),
  };
}

function readAttempt(shopId: string): Attempt | null {
  const saved = readPhone(storageKey(shopId));
  return saved ? (JSON.parse(saved) as Attempt) : null;
}
