import { Check } from "lucide-react";
import { STATUS_TEXT } from "@/lib/customer/orders";
import {
  COMPLETED,
  type Fulfilment,
  type OrderStatus,
} from "@/lib/shop/orders";
import { cn } from "@/lib/utils";

const FIRST: OrderStatus[] = ["new", "accepted", "preparing"];
const STEPS: Record<Fulfilment, OrderStatus[]> = {
  delivery: [...FIRST, "out_for_delivery", "delivered"],
  pickup: [...FIRST, "ready_for_pickup", "picked_up"],
};

type OrderStepsProps = { fulfilment: Fulfilment; status: OrderStatus };

/** How far the order is. Not for one that waits for the customer, or that was called off. */
export function OrderSteps({ fulfilment, status }: OrderStepsProps) {
  const steps = STEPS[fulfilment];
  const current = steps.indexOf(status);
  return (
    <ol aria-label="Progress" className="flex flex-col">
      {steps.map((step, index) => {
        const isDone =
          index < current || (index === current && COMPLETED.includes(step));
        const isCurrent = index === current;
        return (
          <li
            key={step}
            aria-current={isCurrent ? "step" : undefined}
            className="group flex gap-3"
          >
            <span aria-hidden className="flex flex-col items-center">
              <span
                className={cn(
                  "flex size-6 items-center justify-center rounded-full border-2",
                  isDone && "border-primary-500 bg-primary-500 text-on-primary",
                  isCurrent && !isDone && "border-primary-500",
                  !isDone && !isCurrent && "border-line-strong",
                )}
              >
                {isDone ? <Check strokeWidth={3} className="size-4" /> : null}
                {isCurrent && !isDone ? (
                  <span className="size-2.5 rounded-full bg-primary-500" />
                ) : null}
              </span>
              <span
                className={cn(
                  "h-5 w-0.5 group-last:hidden",
                  index < current ? "bg-primary-500" : "bg-line-strong",
                )}
              />
            </span>
            <span
              className={
                isCurrent ? "text-heading-sm" : "text-body-md text-fg-secondary"
              }
            >
              {step === "new" && !isCurrent
                ? "Order placed"
                : STATUS_TEXT[step]}
              {isDone ? <span className="sr-only"> (done)</span> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
