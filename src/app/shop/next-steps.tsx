"use client";

import type { ComponentProps, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { MyShop } from "@/lib/shop/my-shop";
import {
  acceptOrder,
  moveOn,
  STATUS_TEXT,
  type Order,
  type Weights,
} from "@/lib/shop/orders";
import { useChange } from "@/lib/use-change";
import { useDoubleTap } from "@/lib/use-double-tap";

type NextStepsProps = {
  shop: MyShop;
  order: Order;
  /** Of a new order. They are saved when it is accepted. */
  weights: Weights;
  onSave: (change: () => PromiseLike<unknown>, done: string) => Promise<void>;
  /** For a step that needs an answer first. */
  onAsk: (question: "reject" | "payment") => void;
};

/** What the seller can do with the order next, always in reach at the bottom. */
export function NextSteps({
  shop,
  order: { id, status },
  weights,
  onSave,
  onAsk,
}: NextStepsProps) {
  const { running, failure, run } = useChange();
  const isDoubleTap = useDoubleTap(status);

  function act(name: string, change: () => PromiseLike<unknown>, done: string) {
    if (isDoubleTap()) return;
    void run(name, () => onSave(change, done));
  }

  const move = (next: "preparing" | "out_for_delivery") =>
    act(
      next,
      () => moveOn(id, next),
      `Marked as ${STATUS_TEXT[next].toLowerCase()}`,
    );

  let steps: ReactNode;
  if (status === "new" && shop.can("orders.accept")) {
    steps = (
      <>
        <Step variant="destructive" onClick={() => onAsk("reject")}>
          Reject
        </Step>
        <Step
          loading={running === "accept"}
          onClick={() =>
            act("accept", () => acceptOrder(id, weights), "Order accepted")
          }
        >
          Accept
        </Step>
      </>
    );
  } else if (!shop.can("orders.update")) {
    return null;
  } else if (status === "accepted" || status === "preparing") {
    steps = (
      <>
        <Step
          variant={status === "accepted" ? "secondary" : "primary"}
          loading={running === "out_for_delivery"}
          onClick={() => move("out_for_delivery")}
        >
          Out for delivery
        </Step>
        {status === "accepted" ? (
          <Step
            loading={running === "preparing"}
            onClick={() => move("preparing")}
          >
            Start preparing
          </Step>
        ) : null}
      </>
    );
  } else if (status === "out_for_delivery") {
    steps = <Step onClick={() => onAsk("payment")}>Delivered</Step>;
  } else {
    return null;
  }

  return (
    <div className="sticky bottom-0 z-10 flex flex-col gap-3 border-t border-line bg-app p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
      {failure ? (
        <p role="alert" className="text-body-md text-error">
          {failure}
        </p>
      ) : null}
      <div className="flex gap-3">{steps}</div>
    </div>
  );
}

function Step(props: ComponentProps<typeof Button>) {
  return <Button size="xl" className="flex-1 px-3" {...props} />;
}
