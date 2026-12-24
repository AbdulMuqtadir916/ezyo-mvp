import type { ProductDetails, Size } from "@/lib/shop/catalogue";

export type CardPrice = {
  /** What the price is for: "1 kg pack", "per kg" or "3 sizes". */
  unit: string;
  /** Money is in paise. */
  price: number;
  /** Other sizes cost more. */
  isFrom: boolean;
  /** Only when it is higher than the price. */
  mrp: number | null;
  /** Whole percents below the MRP, or 0. */
  percentOff: number;
};

/** The price of a product, or of one of its sizes. */
export function cardPrice(product: ProductDetails, size?: Size): CardPrice {
  const { unit } = product;
  if (product.weight_config) {
    const { unit, price_per_unit } = product.weight_config;
    return { ...plain(price_per_unit), unit: `per ${unit}` };
  }
  if (size) return { ...plain(size.selling_price, size.mrp), unit };
  if (product.variant_mode === "size") {
    const sizes = product.size_variant;
    const prices = sizes.map((one) => one.selling_price);
    const price = Math.min(...prices);
    return {
      ...plain(price),
      unit: `${sizes.length} ${sizes.length === 1 ? "size" : "sizes"}`,
      isFrom: prices.some((one) => one !== price),
    };
  }
  return { ...plain(product.selling_price ?? 0, product.mrp), unit };
}

function plain(price: number, mrp: number | null = null) {
  const shown = mrp !== null && mrp > price ? mrp : null;
  return {
    price,
    isFrom: false,
    mrp: shown,
    percentOff: shown ? Math.floor(((shown - price) * 100) / shown) : 0,
  };
}

/** "1 bunch", "2 × bunch", "1 × 500 ml pack": a unit is what the shop wrote. */
export const countText = (count: number, unit: string) =>
  count === 1 && !/^\d/.test(unit) ? `1 ${unit}` : `${count} × ${unit}`;
