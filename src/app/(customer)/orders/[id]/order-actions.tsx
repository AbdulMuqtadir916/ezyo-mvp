"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import {
  cancelOrder,
  confirmOrder,
  markPickedUp,
  type Order,
} from "@/lib/customer/orders";
import { formatPaise } from "@/lib/money";
import { useChange } from "@/lib/use-change";
import { useDoubleTap } from "@/lib/use-double-tap";

type OrderActionsProps = {
  order: Order;
  /** Also after a failure: then the order may have changed in the meantime. */
  onChanged: () => void;
};

/** What the customer can still do. Once the shop has accepted: only collect a pickup. */
export function OrderActions({ order, onChanged }: OrderActionsProps) {
  const { running, failure, run } = useChange();
  const [isAsking, setAsking] = useState(false);
  const { status } = order;
  const isChanged = status === "awaiting_customer";
  const isDoubleTap = useDoubleTap(status);

  async function confirm() {
    if (isDoubleTap()) return;
    await run("confirm", () => confirmOrder(order.id));
    onChanged();
  }

  async function cancel() {
    if (await run("cancel", () => cancelOrder(order.id))) setAsking(false);
    onChanged();
  }

  async function pickUp() {
    if (await run("pickup", () => markPickedUp(order.id))) setAsking(false);
    onChanged();
  }

  const canAnswer = isChanged || status === "new";
  const canPickUp = status === "ready_for_pickup";
  const isSheetOpen = (canAnswer || canPickUp) && isAsking;
  if (!canAnswer && !canPickUp && !failure) return null;
  return (
    <div className="flex flex-col gap-3">
      {/* The shop can be faster than the customer. The sheet is gone by then. */}
      {failure && !isSheetOpen ? (
        <p role="alert" className="text-body-md text-error">
          {failure}
        </p>
      ) : null}
      {isChanged ? (
        <Button
          size="xl"
          loading={running === "confirm"}
          onClick={() => void confirm()}
        >
          Confirm · {formatPaise(order.grand_total)}
        </Button>
      ) : null}
      {canAnswer ? (
        <Button
          variant="destructive"
          disabled={running !== undefined}
          onClick={() => setAsking(true)}
        >
          Cancel order
        </Button>
      ) : null}
      {canPickUp ? (
        <Button size="xl" onClick={() => setAsking(true)}>
          I picked it up
        </Button>
      ) : null}
      {isSheetOpen && canPickUp ? (
        <AskSheet
          title="Did you collect your order?"
          text={`This tells ${order.shop.name} that you have it. You cannot undo this.`}
          no="Not yet"
          yes="Yes, I have it"
          isSaving={running !== undefined}
          failure={failure}
          onYes={() => void pickUp()}
          onClose={() => setAsking(false)}
        />
      ) : isSheetOpen ? (
        <AskSheet
          title="Cancel this order?"
          text={`${order.shop.name} will not prepare it. You cannot undo this.`}
          no="Keep order"
          yes="Cancel order"
          isDestructive
          isSaving={running !== undefined}
          failure={failure}
          onYes={() => void cancel()}
          onClose={() => setAsking(false)}
        />
      ) : null}
    </div>
  );
}

type AskSheetProps = {
  title: string;
  text: string;
  no: string;
  yes: string;
  isDestructive?: boolean;
  isSaving: boolean;
  failure: string | undefined;
  onYes: () => void;
  onClose: () => void;
};

/** For what cannot be undone. */
function AskSheet(props: AskSheetProps) {
  const { title, text, no, yes, isDestructive = false } = props;
  const { isSaving, failure, onYes, onClose } = props;
  const isDoubleTap = useDoubleTap();

  return (
    <Sheet title={title} onClose={onClose}>
      <p className="text-body-md">{text}</p>
      {failure ? (
        <p role="alert" className="text-body-md text-error">
          {failure}
        </p>
      ) : null}
      <div className="flex flex-col gap-4 md:mt-2 md:flex-row md:gap-3 md:*:flex-auto">
        <Button variant="secondary" onClick={onClose}>
          {no}
        </Button>
        <Button
          variant={isDestructive ? "destructive" : "primary"}
          loading={isSaving}
          onClick={() => {
            if (!isDoubleTap()) onYes();
          }}
        >
          {yes}
        </Button>
      </div>
    </Sheet>
  );
}
