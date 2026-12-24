"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Chip, ChipGroup } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { weightPrice } from "@/lib/customer/weight";
import { formatPaise } from "@/lib/money";
import {
  amountOf,
  PAYMENT_TEXT,
  toWeight,
  weightRange,
  withoutItems,
  withUnit,
  type Order,
  type OrderLine,
  type PaymentMethod,
} from "@/lib/shop/orders";
import { useChange } from "@/lib/use-change";
import { useDoubleTap } from "@/lib/use-double-tap";

type QuestionSheetProps = {
  title: string;
  /** The text on the button. */
  button: string;
  /** The order ends without a delivery. */
  isDestructive?: boolean;
  /** Undefined while the answer is not complete. */
  save: (() => Promise<unknown>) | undefined;
  onClose: () => void;
  /** Say what is missing once it is checked. */
  children: (isChecked: boolean) => ReactNode;
};

/** One question about an order. It closes when the answer is saved. */
function QuestionSheet({
  title,
  button,
  isDestructive,
  save,
  onClose,
  children,
}: QuestionSheetProps) {
  const { running, failure, run } = useChange();
  const [isChecked, setChecked] = useState(false);
  const isDoubleTap = useDoubleTap();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const form = event.currentTarget;
    if (isDoubleTap()) return;
    setChecked(true);
    // Closed while it was saving? Then a sheet that is open by now is another one.
    if (save && (await run("save", save)) && form.isConnected) onClose();
  }

  return (
    <Sheet title={title} onClose={onClose}>
      <form
        noValidate
        onSubmit={(event) => void submit(event)}
        className="flex flex-col gap-4"
      >
        {children(isChecked)}
        {failure ? (
          <p role="alert" className="text-body-md text-error">
            {failure}
          </p>
        ) : null}
        <Button
          type="submit"
          variant={isDestructive ? "destructive" : "primary"}
          className={isDestructive ? "bg-app" : undefined}
          loading={running !== undefined}
        >
          {button}
        </Button>
      </form>
    </Sheet>
  );
}

const REASONS = [
  "Out of stock",
  "Shop closed",
  "Too busy",
  "Can't deliver to area",
];
const OTHER = "Other";

type ReasonSheetProps = {
  title: string;
  button: string;
  onSave: (reason: string) => Promise<unknown>;
  onClose: () => void;
};

/** Asks why, before the shop rejects or cancels an order. */
export function ReasonSheet({ onSave, ...sheet }: ReasonSheetProps) {
  const name = useId();
  const [picked, setPicked] = useState<string>();
  const [other, setOther] = useState("");
  const reason = picked === OTHER ? other.trim() : picked;

  return (
    <QuestionSheet
      {...sheet}
      isDestructive
      save={reason ? () => onSave(reason) : undefined}
    >
      {(isChecked) => (
        <>
          <ChipGroup
            label="Why? The customer may see this."
            error={isChecked && !picked ? "Choose a reason." : undefined}
          >
            {[...REASONS, OTHER].map((one) => (
              <Chip
                key={one}
                type="radio"
                name={name}
                checked={picked === one}
                onChange={() => setPicked(one)}
              >
                {one}
              </Chip>
            ))}
          </ChipGroup>
          {picked === OTHER ? (
            <Input
              label="Reason"
              maxLength={100}
              value={other}
              onChange={(event) => setOther(event.target.value)}
              error={isChecked && !reason ? "Enter a reason." : undefined}
            />
          ) : null}
        </>
      )}
    </QuestionSheet>
  );
}

type WeightSheetProps = {
  line: OrderLine;
  onSave: (weight: number) => Promise<unknown>;
  onClose: () => void;
};

/** Asks what the scale says. */
export function WeightSheet({ line, onSave, onClose }: WeightSheetProps) {
  const [text, setText] = useState(String(line.actual_weight ?? ""));
  const ordered = line.ordered_weight ?? 0;
  const weight = toWeight(text, ordered);
  const { min, max } = weightRange(ordered);
  const range = `${min} to ${withUnit(line, max)}`;

  return (
    <QuestionSheet
      title={`Weight of ${line.name_snapshot}`}
      button="Save"
      save={weight === null ? undefined : () => onSave(weight)}
      onClose={onClose}
    >
      {(isChecked) => (
        <>
          <p className="text-body-md text-fg-secondary">
            The customer ordered {withUnit(line, ordered)}. You can enter{" "}
            {range}.
          </p>
          <Input
            label="What the scale says"
            inputMode="decimal"
            autoComplete="off"
            value={text}
            onChange={(event) => setText(event.target.value)}
            error={isChecked && weight === null ? `Enter ${range}.` : undefined}
          />
          {weight !== null ? (
            <p className="text-body-md">
              New price: {formatPaise(weightPrice(line.unit_price, weight))}
            </p>
          ) : null}
        </>
      )}
    </QuestionSheet>
  );
}

type RemoveSheetProps = {
  order: Order;
  /** Without stock.edit, items can only be taken out of this order. */
  canEditStock: boolean;
  onSave: (itemIds: string[], alsoOutOfStock: boolean) => Promise<unknown>;
  onClose: () => void;
};

/** Asks what is not available. The customer then confirms the rest. */
export function RemoveSheet({
  order,
  canEditStock,
  onSave,
  onClose,
}: RemoveSheetProps) {
  const [picked, setPicked] = useState<string[]>([]);
  const [isMarking, setMarking] = useState(canEditStock);
  const isNone = picked.length === 0;
  const isAll = picked.length === order.order_item.length;
  const total = withoutItems(order, picked).grand_total;

  return (
    <QuestionSheet
      title="Remove items"
      button="Remove and ask the customer"
      save={isNone || isAll ? undefined : () => onSave(picked, isMarking)}
      onClose={onClose}
    >
      {(isChecked) => (
        <>
          <ChipGroup
            label="What is not available?"
            error={
              isAll
                ? "That is every item. Reject the order instead."
                : isChecked && isNone
                  ? "Choose at least one item."
                  : undefined
            }
          >
            {order.order_item.map((line) => (
              <Chip
                key={line.id}
                type="checkbox"
                checked={picked.includes(line.id)}
                onChange={(event) =>
                  setPicked(
                    event.target.checked
                      ? [...picked, line.id]
                      : picked.filter((id) => id !== line.id),
                  )
                }
              >
                {line.name_snapshot} {amountOf(line)}
              </Chip>
            ))}
          </ChipGroup>
          {canEditStock ? (
            <Switch
              label="Also mark as out of stock"
              checked={isMarking}
              onChange={(event) => setMarking(event.target.checked)}
            />
          ) : null}
          <p className="text-body-md text-fg-secondary">
            The customer has to confirm the new total
            {isNone || isAll ? "" : `, ${formatPaise(total)}`}.
          </p>
        </>
      )}
    </QuestionSheet>
  );
}

type PaymentSheetProps = {
  /** What the customer chose at checkout. */
  chosen: PaymentMethod;
  onSave: (paidWith: PaymentMethod) => Promise<unknown>;
  onClose: () => void;
};

/** Asks how the customer paid, before an order counts as delivered. */
export function PaymentSheet({ chosen, onSave, onClose }: PaymentSheetProps) {
  const name = useId();
  const [paidWith, setPaidWith] = useState(chosen);

  return (
    <QuestionSheet
      title="Order delivered"
      button="Mark as delivered"
      save={() => onSave(paidWith)}
      onClose={onClose}
    >
      {() => (
        <ChipGroup label="How did the customer pay?">
          {(["cash", "upi"] as const).map((method) => (
            <Chip
              key={method}
              type="radio"
              name={name}
              checked={paidWith === method}
              onChange={() => setPaidWith(method)}
            >
              {PAYMENT_TEXT[method]}
            </Chip>
          ))}
        </ChipGroup>
      )}
    </QuestionSheet>
  );
}
