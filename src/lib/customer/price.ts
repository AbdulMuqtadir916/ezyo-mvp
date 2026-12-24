import type { ProductDetails } from "@/lib/shop/catalogue";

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

export function cardPrice(product: ProductDetails): CardPrice {
  const plain = { isFrom: false, mrp: null, percentOff: 0 };
  if (product.weight_config) {
    const { unit, price_per_unit } = product.weight_config;
    return { ...plain, unit: `per ${unit}`, price: price_per_unit };
  }
  if (product.variant_mode === "size") {
    const sizes = product.size_variant;
    const prices = sizes.map((size) => size.selling_price);
    const price = Math.min(...prices);
    return {
      ...plain,
      unit: `${sizes.length} ${sizes.length === 1 ? "size" : "sizes"}`,
      price,
      isFrom: prices.some((one) => one !== price),
    };
  }
  const price = product.selling_price ?? 0;
  const mrp = product.mrp !== null && product.mrp > price ? product.mrp : null;
  return {
    ...plain,
    unit: product.unit,
    price,
    mrp,
    percentOff: mrp ? Math.floor(((mrp - price) * 100) / mrp) : 0,
  };
}
