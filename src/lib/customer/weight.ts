import type { ProductDetails } from "@/lib/shop/catalogue";

type Weights = Pick<
  NonNullable<ProductDetails["weight_config"]>,
  "min_qty" | "max_qty" | "step"
>;

const COMMON = [0.25, 0.5, 1, 2, 5, 10];

/** The database keeps three decimals. Whole numbers avoid 0.1 + 0.2 = 0.30000000000000004. */
const toThousandths = (weight: number) => Math.round(weight * 1000);

/** How many steps fit above the smallest weight. The largest one can lie between two steps. */
export function lastStep({ min_qty, max_qty, step }: Weights): number {
  return Math.floor(
    (toThousandths(max_qty) - toThousandths(min_qty)) / toThousandths(step),
  );
}

/** Step 0 is the smallest weight. A step outside the range gives the nearest one inside it. */
export function weightAt(weights: Weights, step: number): number {
  const inside = Math.min(Math.max(step, 0), lastStep(weights));
  return (
    (toThousandths(weights.min_qty) + inside * toThousandths(weights.step)) /
    1000
  );
}

/** The step of a weight. Null when this product is not sold in that weight. */
export function stepOf(weights: Weights, weight: number): number | null {
  const step =
    (toThousandths(weight) - toThousandths(weights.min_qty)) /
    toThousandths(weights.step);
  return Number.isInteger(step) && step >= 0 && step <= lastStep(weights)
    ? step
    : null;
}

/** The usual weights this product is sold in, to get to one in a single tap. */
export function commonWeights(weights: Weights): number[] {
  return COMMON.filter((weight) => stepOf(weights, weight) !== null);
}

/** In paise, rounded like the database rounds it. */
export function weightPrice(pricePerUnit: number, weight: number): number {
  return Math.round((pricePerUnit * toThousandths(weight)) / 1000);
}
