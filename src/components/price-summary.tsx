import { formatPaise } from "@/lib/money";
import type { Fulfilment } from "@/lib/shop/orders";

type PriceSummaryProps = {
  items: number;
  delivery: number;
  total: number;
  fulfilment?: Fulfilment;
  /** What the customer pays the rider at the door. It is not part of the total. */
  riderFee?: number | null;
  /** Something is sold by weight, so the shop can still change the total a little. */
  isEstimate?: boolean;
};

/** All amounts are in paise. */
export function PriceSummary(props: PriceSummaryProps) {
  const { items, delivery, total, isEstimate = false } = props;
  const { fulfilment = "delivery", riderFee = null } = props;
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-y-2 text-body-md">
      <dt>Items</dt>
      <dd className="text-right">{formatPaise(items)}</dd>
      <dt>{fulfilment === "pickup" ? "Self pickup" : "Delivery"}</dt>
      <dd className="text-right">
        {riderFee !== null
          ? `${formatPaise(riderFee)} to the rider`
          : delivery === 0
            ? "Free"
            : formatPaise(delivery)}
      </dd>
      <dt className="border-t border-line pt-2 text-heading-sm">
        {isEstimate
          ? "Estimated total"
          : riderFee !== null
            ? "Total for the shop"
            : "Total"}
      </dt>
      <dd className="border-t border-line pt-2 text-right text-heading-sm">
        {formatPaise(total)}
      </dd>
    </dl>
  );
}
