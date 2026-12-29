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

/** What the seller can do with the order next. It goes in the BottomBar. */
export function NextSteps({
  shop,
  order: { id, status, fulfilment },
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

  const isPickup = fulfilment === "pickup";
  const packed = isPickup ? "ready_for_pickup" : "out_for_delivery";

  const move = (next: "preparing" | typeof packed) =>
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
          loading={running === packed}
          onClick={() => move(packed)}
        >
          {STATUS_TEXT[packed]}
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
  } else if (status === packed) {
    steps = (
      <Step onClick={() => onAsk("payment")}>
        {isPickup ? "Picked up" : "Delivered"}
      </Step>
    );
  } else {
    return null;
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl bg-app p-3 shadow-md">
      {failure ? (
        <p role="alert" className="text-body-md text-error">
          {failure}
        </p>
      ) : null}
      {/* Two long buttons don't fit beside each other on the smallest phones. */}
      <div className="flex flex-wrap gap-3">{steps}</div>
    </div>
  );
}

function Step(props: ComponentProps<typeof Button>) {
  return <Button size="xl" className="flex-1 px-3" {...props} />;
}
