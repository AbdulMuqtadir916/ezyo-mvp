"use client";

import { EllipsisVertical } from "lucide-react";
import { useState, type ComponentProps, type KeyboardEvent } from "react";
import { CARD_LINK } from "@/components/card";
import { Badge } from "@/components/ui/badge";
import {
  checkItemDraft,
  saveListNode,
  takeOverNew,
  toItemDraft,
  type ItemDraft,
  type ListItem,
} from "@/lib/admin/ezyo-lists";
import { hasLeft } from "@/lib/has-left";
import { useChange } from "@/lib/use-change";
import { cn } from "@/lib/utils";

type ItemTableProps = {
  items: ListItem[];
  /** Gets the button that was tapped. */
  onActions: (item: ListItem, button: Element) => void;
  onSaved: () => void;
};

/** For wide screens. The cells can be changed: a row saves on Enter, or when the person leaves it. */
export function ItemTable({ items, onActions, onSaved }: ItemTableProps) {
  return (
    <div className="p-4 pt-3 max-md:hidden">
      <div className="overflow-x-auto rounded-xl bg-app p-2">
        <table className="w-full text-left text-body-md">
          <thead className="text-label-md text-fg-secondary">
            <tr>
              <th scope="col" className="p-2">
                Name
              </th>
              <th scope="col" className="w-24 p-2">
                Unit
              </th>
              <th scope="col" className="w-22 p-2">
                Smallest
              </th>
              <th scope="col" className="w-22 p-2">
                Largest
              </th>
              <th scope="col" className="w-22 p-2">
                Step
              </th>
              <th scope="col" className="w-24 p-2">
                MRP (₹)
              </th>
              <th scope="col" className="w-24 p-2">
                State
              </th>
              <th scope="col" className="w-12">
                <span className="sr-only">More</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <Row
                key={item.id}
                item={item}
                onActions={(button) => onActions(item, button)}
                onSaved={onSaved}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

type RowProps = {
  item: ListItem;
  onActions: (button: Element) => void;
  onSaved: () => void;
};

function Row({ item, onActions, onSaved }: RowProps) {
  const { running, failure, run } = useChange();
  const [saved, setSaved] = useState(() => toItemDraft(item));
  const [draft, setDraft] = useState(saved);
  const [sent, setSent] = useState<ItemDraft>();

  // The list was loaded again. Take over what is new, but keep what is being typed.
  const now = toItemDraft(item);
  if (JSON.stringify(now) !== JSON.stringify(saved)) {
    setSaved(now);
    setDraft(takeOverNew(draft, { saved, now, sent }));
  }

  const isChanged = JSON.stringify(draft) !== JSON.stringify(saved);
  const { details, problems } = checkItemDraft(draft);
  const message =
    failure ?? (isChanged ? Object.values(problems ?? {})[0] : undefined);
  const { mode } = draft;

  async function save() {
    if (!isChanged || !details || running) return;
    setSent(draft);
    if (await run("save", () => saveListNode(item, draft.name.trim(), details)))
      onSaved();
    // Not saved: a later reload must not replace what was typed.
    else setSent(undefined);
  }
  function press(event: KeyboardEvent) {
    if (event.key === "Enter") void save();
    if (event.key === "Escape") setDraft(saved);
  }
  const cell = (
    key: "name" | "unit" | "min" | "max" | "step" | "mrp",
    label: string,
  ) => (
    <Cell
      label={`${label} of ${item.name}`}
      inputMode={key === "name" || key === "unit" ? undefined : "decimal"}
      value={draft[key]}
      aria-invalid={isChanged && problems?.[key] ? true : undefined}
      onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}
      onKeyDown={press}
    />
  );
  const nothing = <span className="px-2 text-fg-secondary">–</span>;

  return (
    <>
      <tr
        aria-busy={running !== undefined || undefined}
        onBlur={(event) => {
          if (hasLeft(event)) void save();
        }}
        className="border-t border-line"
      >
        <td className="py-1">{cell("name", "Name")}</td>
        <td>
          {mode === "weight" ? (
            <span className="px-2">{draft.weightUnit}</span>
          ) : (
            cell("unit", "Unit")
          )}
        </td>
        {mode === "size" ? (
          <td colSpan={3} className="px-2">
            {draft.ticked.join(", ")}
          </td>
        ) : mode === "weight" ? (
          <>
            <td>{cell("min", "Smallest amount")}</td>
            <td>{cell("max", "Largest amount")}</td>
            <td>{cell("step", "Step")}</td>
          </>
        ) : (
          <>
            <td>{nothing}</td>
            <td>{nothing}</td>
            <td>{nothing}</td>
          </>
        )}
        <td>{mode === "none" ? cell("mrp", "MRP") : nothing}</td>
        <td className="px-2">
          <Badge variant={item.published_at ? "open" : "closed"}>
            {item.published_at ? "Published" : "Draft"}
          </Badge>
        </td>
        <td>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-label={`Change ${item.name}`}
            onClick={(event) => onActions(event.currentTarget)}
            className={cn(
              CARD_LINK,
              "flex size-11 items-center justify-center rounded-full",
            )}
          >
            <EllipsisVertical aria-hidden className="size-5" />
          </button>
        </td>
      </tr>
      {message ? (
        <tr>
          <td colSpan={8} className="px-2 pb-2">
            <p role="alert" className="text-label-sm text-error">
              {message}
            </p>
          </td>
        </tr>
      ) : null}
    </>
  );
}

function Cell({
  label,
  ...props
}: ComponentProps<"input"> & { label: string }) {
  return (
    <input
      aria-label={label}
      autoComplete="off"
      maxLength={80}
      className="h-11 w-full rounded-sm border-[1.5px] border-transparent bg-transparent px-2 text-body-md outline-none hover:border-line focus:border-line-primary aria-invalid:border-error"
      {...props}
    />
  );
}
