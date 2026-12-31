"use client";

import { useId, useState } from "react";
import { Chip, ChipGroup } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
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
import { isBack } from "@/lib/shop/rides";
import { QuestionSheet } from "./question-sheet";

const REASONS = ["Out of stock", "Shop closed", "Too busy"];

const reasonsFor = (order: Order) => [
  ...(order.status === "ready_for_pickup" ? ["Not collected"] : []),
  ...(isBack(order) ? ["Could not be delivered"] : []),
  ...REASONS,
  ...(order.fulfilment === "delivery" ? ["Can't deliver to area"] : []),
];
const OTHER = "Other";

type ReasonSheetProps = {
  order: Order;
  title: string;
  button: string;
  /** What else happens. */
  note?: string;
  onSave: (reason: string) => Promise<unknown>;
  onClose: () => void;
};

/** Asks why, before the shop rejects or cancels an order. */
export function ReasonSheet({
  order,
  note,
  onSave,
  ...sheet
}: ReasonSheetProps) {
  const name = useId();
  const [picked, setPicked] = useState<string>();
  const [other, setOther] = useState("");
  const reason = picked === OTHER ? other.trim() : picked;

  return (
    <QuestionSheet
      {...sheet}
      cancel="Keep order"
      isDestructive
      save={reason ? () => onSave(reason) : undefined}
    >
      {(isChecked) => (
        <>
          {note ? (
            <p className="text-body-md text-fg-secondary">{note}</p>
          ) : null}
          <ChipGroup
            label="Why? The customer may see this."
            error={isChecked && !picked ? "Choose a reason." : undefined}
          >
            {[...reasonsFor(order), OTHER].map((one) => (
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
  title: string;
  button: string;
  /** What the customer chose at checkout, or what was recorded. */
  chosen: PaymentMethod;
  onSave: (paidWith: PaymentMethod) => Promise<unknown>;
  onClose: () => void;
};

/** Asks how the customer paid, before an order counts as completed. */
export function PaymentSheet({ chosen, onSave, ...sheet }: PaymentSheetProps) {
  const name = useId();
  const [paidWith, setPaidWith] = useState(chosen);

  return (
    <QuestionSheet {...sheet} save={() => onSave(paidWith)}>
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
