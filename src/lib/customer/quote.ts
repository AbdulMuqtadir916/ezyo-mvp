import { formatPaise } from "@/lib/money";
import type { Fulfilment } from "@/lib/shop/orders";
import { getSupabase } from "@/lib/supabase/client";
import type { CartLine } from "./cart";
import type { DeliveryPlace } from "./place";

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
  /** Where a pickup is collected. Null while there is no saved address. */
  shop_address: string | null;
  shop_lat: number | null;
  shop_lng: number | null;
  blocked_by: "address" | "closed" | "items" | "minimum" | null;
};

/** How the shop gets paid and where it is come with an address, which an order needs too. */
const ONLY_WITH_ADDRESS = {
  accepted_payment_methods: [],
  upi_id: null,
  upi_qr_url: null,
  shop_address: null,
  shop_lat: null,
  shop_lng: null,
};

/**
 * What the cart costs now, and whether it can be ordered. The database works it out. Null for
 * a shop that is not on Ezyo at the moment.
 */
export async function loadQuote(
  shopId: string,
  { id, lat, lng }: DeliveryPlace,
  lines: CartLine[],
  fulfilment: Fulfilment = "delivery",
): Promise<Quote | null> {
  const cart = toCart(lines);
  if (id) {
    const { data } = await getSupabase()
      .rpc("quote_order", {
        shop_id: shopId,
        address_id: id,
        cart,
        fulfilment,
      })
      .throwOnError();
    return data as Quote;
  }
  const { data, error } = await getSupabase().rpc("quote_cart", {
    shop_id: shopId,
    lat,
    lng,
    cart,
  });
  if (error?.code === "PT404") return null;
  if (error) throw error;
  return {
    ...ONLY_WITH_ADDRESS,
    ...(data as Omit<Quote, keyof typeof ONLY_WITH_ADDRESS>),
  };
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

export function whyBlocked(
  quote: Quote,
  placeLabel: string,
  fulfilment: Fulfilment = "delivery",
): string | null {
  switch (quote.blocked_by) {
    case "address":
      return fulfilment === "pickup"
        ? `${quote.shop_name} does not take orders from ${placeLabel} right now.`
        : `${quote.shop_name} can't deliver to ${placeLabel} right now.`;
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
