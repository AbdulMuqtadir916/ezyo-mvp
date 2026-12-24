import { formatPaise } from "@/lib/money";
import { getSupabase } from "@/lib/supabase/client";
import type { CartLine } from "./cart";

export type PaymentMethod = "cash" | "upi";

export type QuoteLine = {
  product_id: string;
  size_id: string | null;
  amount: number;
  /** With the size in it. Null when it is no longer sold. */
  name: string | null;
  unit: string | null;
  /** Only for a product sold by weight. */
  min_qty: number | null;
  max_qty: number | null;
  step: number | null;
  /** Money is in paise. */
  unit_price: number | null;
  line_total: number | null;
  problem: "gone" | "out_of_stock" | "amount" | null;
};

export type Quote = {
  shop_name: string;
  lines: QuoteLine[];
  items_total: number;
  delivery_fee: number;
  grand_total: number;
  min_order_value: number | null;
  free_delivery_above: number | null;
  accepted_payment_methods: PaymentMethod[];
  upi_id: string | null;
  /** A path in the storage, like the photos. */
  upi_qr_url: string | null;
  blocked_by: "address" | "closed" | "items" | "minimum" | null;
};

/** What the cart costs now, and whether it can be ordered. The database works it out. */
export async function loadQuote(
  shopId: string,
  addressId: string,
  lines: CartLine[],
): Promise<Quote> {
  const { data } = await getSupabase()
    .rpc("quote_order", {
      shop_id: shopId,
      address_id: addressId,
      cart: toCart(lines),
    })
    .throwOnError();
  return data as Quote;
}

export const isPriceOf = (quoted: QuoteLine, line: CartLine) =>
  quoted.product_id === line.productId && quoted.size_id === line.sizeId;

/** The last answer, for a cart that lost some items since. The next answer is on its way. */
export function withoutRemoved(quote: Quote, lines: CartLine[]): Quote {
  const left = quote.lines.filter((quoted) =>
    lines.some((line) => isPriceOf(quoted, line)),
  );
  const isSolved =
    quote.blocked_by === "items" && left.every(({ problem }) => !problem);
  return {
    ...quote,
    lines: left,
    blocked_by: isSolved ? null : quote.blocked_by,
  };
}

/** The cart as the database reads it. */
export function toCart(lines: CartLine[]) {
  return lines.map(({ productId, sizeId, mode, amount }) => ({
    product_id: productId,
    size_id: sizeId,
    variant_mode: mode,
    amount,
  }));
}

export function whyBlocked(quote: Quote, addressLabel: string): string | null {
  switch (quote.blocked_by) {
    case "address":
      return `${quote.shop_name} can't deliver to ${addressLabel} right now.`;
    case "closed":
      return `${quote.shop_name} is closed now. Your cart stays here until it opens.`;
    case "items":
      return "Some items cannot be ordered. Remove them to go on.";
    case "minimum":
      return `The minimum order is ${formatPaise(quote.min_order_value ?? 0)}. Add ${formatPaise((quote.min_order_value ?? 0) - quote.items_total)} more.`;
    case null:
      return null;
  }
}

export const PROBLEMS = {
  gone: "The shop no longer sells this.",
  out_of_stock: "Out of stock.",
  amount: "The shop now sells this in other amounts.",
};
