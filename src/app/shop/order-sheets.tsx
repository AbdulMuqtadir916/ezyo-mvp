"use client";

import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Chip, ChipGroup } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { weightPrice } from "@/lib/customer/weight";
import { formatPaise } from "@/lib/money";
import {
  toWeight,
  weightRange,
  withUnit,
  type OrderLine,
} from "@/lib/shop/orders";
import { useChange } from "@/lib/use-change";

const OTHER = "Other";

type ReasonSheetProps = {
  title: string;
  reasons: string[];
  /** The text on the button. */
  button: string;
  onSave: (reason: string) => Promise<unknown>;
  onClose: () => void;
};

/** Asks why, before an order ends without a delivery. */
export function ReasonSheet({
  title,
  reasons,
  button,
  onSave,
  onClose,
}: ReasonSheetProps) {
  const name = useId();
  const { running, failure, run } = useChange();
  const [picked, setPicked] = useState<string>();
  const [other, setOther] = useState("");
  const [isChecked, setChecked] = useState(false);
  const reason = picked === OTHER ? other.trim() : picked;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setChecked(true);
    if (reason && (await run("save", () => onSave(reason)))) onClose();
  }

  return (
    <Sheet title={title} onClose={onClose}>
      <form
        noValidate
        onSubmit={(event) => void submit(event)}
        className="flex flex-col gap-4"
      >
        <ChipGroup
          label="Why? The customer may see this."
          error={isChecked && !picked ? "Choose a reason." : undefined}
        >
          {[...reasons, OTHER].map((one) => (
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
        {failure ? (
          <p role="alert" className="text-body-md text-error">
            {failure}
          </p>
        ) : null}
        <Button
          type="submit"
          variant="destructive"
          className="bg-app"
          loading={running !== undefined}
        >
          {button}
        </Button>
      </form>
    </Sheet>
  );
}

type WeightSheetProps = {
  line: OrderLine;
  onSave: (weight: number) => Promise<unknown>;
  onClose: () => void;
};

/** Asks what the scale says. */
export function WeightSheet({ line, onSave, onClose }: WeightSheetProps) {
  const { running, failure, run } = useChange();
  const [text, setText] = useState(String(line.actual_weight ?? ""));
  const [isChecked, setChecked] = useState(false);
  const ordered = line.ordered_weight ?? 0;
  const weight = toWeight(text, ordered);
  const { min, max } = weightRange(ordered);
  const range = `${min} to ${withUnit(line, max)}`;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setChecked(true);
    if (weight !== null && (await run("save", () => onSave(weight)))) onClose();
  }

  return (
    <Sheet title={`Weight of ${line.name_snapshot}`} onClose={onClose}>
      <form
        noValidate
        onSubmit={(event) => void submit(event)}
        className="flex flex-col gap-4"
      >
        <p className="text-body-md text-fg-secondary">
          The customer ordered {withUnit(line, ordered)}. You can enter {range}.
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
        {failure ? (
          <p role="alert" className="text-body-md text-error">
            {failure}
          </p>
        ) : null}
        <Button type="submit" loading={running !== undefined}>
          Save
        </Button>
      </form>
    </Sheet>
  );
}
