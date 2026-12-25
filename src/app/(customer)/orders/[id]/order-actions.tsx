"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { cancelOrder, confirmOrder, type Order } from "@/lib/customer/orders";
import { formatPaise } from "@/lib/money";
import { useChange } from "@/lib/use-change";
import { useDoubleTap } from "@/lib/use-double-tap";

type OrderActionsProps = {
  order: Order;
  /** Also after a failure: then the order may have changed in the meantime. */
  onChanged: () => void;
};

/** What the customer can still decide: nothing, once the shop has accepted. */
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

  const canAnswer = isChanged || status === "new";
  const isSheetOpen = canAnswer && isAsking;
  if (!canAnswer && !failure) return null;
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
      {isSheetOpen ? (
        <CancelSheet
          shopName={order.shop.name}
          isSaving={running !== undefined}
          failure={failure}
          onCancel={() => void cancel()}
          onClose={() => setAsking(false)}
        />
      ) : null}
    </div>
  );
}

type CancelSheetProps = {
  shopName: string;
  isSaving: boolean;
  failure: string | undefined;
  onCancel: () => void;
  onClose: () => void;
};

function CancelSheet(props: CancelSheetProps) {
  const { shopName, isSaving, failure, onCancel, onClose } = props;
  const isDoubleTap = useDoubleTap();

  return (
    <Sheet title="Cancel this order?" onClose={onClose}>
      <p className="text-body-md">
        {shopName} will not deliver it. You cannot undo this.
      </p>
      {failure ? (
        <p role="alert" className="text-body-md text-error">
          {failure}
        </p>
      ) : null}
      <div className="flex flex-col gap-4 md:mt-2 md:flex-row md:gap-3 md:*:flex-auto">
        <Button variant="secondary" onClick={onClose}>
          Keep order
        </Button>
        <Button
          variant="destructive"
          loading={isSaving}
          onClick={() => {
            if (!isDoubleTap()) onCancel();
          }}
        >
          Cancel order
        </Button>
      </div>
    </Sheet>
  );
}
