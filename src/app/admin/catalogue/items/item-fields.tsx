import { Chip, ChipGroup } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import type { ItemDraft } from "@/lib/admin/ezyo-lists";
import type { SizeList } from "@/lib/shop/catalogue";
import { weightChoices, type Problems } from "@/lib/shop/new-item";

const MODES = [
  { value: "weight", label: "By weight" },
  { value: "none", label: "Per piece or pack" },
  { value: "size", label: "In sizes" },
] as const;

type ItemFieldsProps = {
  draft: ItemDraft;
  problems: Problems;
  change: (part: Partial<ItemDraft>) => void;
  sizeLists: SizeList[];
};

/** How an item of Ezyo's list is sold, without a price. The name is not in it. */
export function ItemFields({
  draft,
  problems,
  change,
  sizeLists,
}: ItemFieldsProps) {
  const list = sizeLists.find(({ id }) => id === draft.sizeListId);
  const choices = draft.mode === "weight" ? weightChoices(draft) : null;
  const field = (
    key: "brand" | "unit" | "mrp" | "barcode" | "min" | "max" | "step",
    label: string,
    inputMode?: "decimal" | "numeric",
  ) => (
    <Input
      label={label}
      inputMode={inputMode}
      autoComplete="off"
      maxLength={40}
      value={draft[key]}
      onChange={(event) => change({ [key]: event.target.value })}
      error={problems[key]}
    />
  );

  return (
    <>
      <ChipGroup label="How is it sold?">
        {MODES.map(({ value, label }) => (
          <Chip
            key={value}
            type="radio"
            name="mode"
            checked={draft.mode === value}
            onChange={() => change({ mode: value })}
          >
            {label}
          </Chip>
        ))}
      </ChipGroup>

      {draft.mode === "weight" ? (
        <>
          <ChipGroup label="Unit">
            {(["kg", "litre"] as const).map((unit) => (
              <Chip
                key={unit}
                type="radio"
                name="weight-unit"
                checked={draft.weightUnit === unit}
                onChange={() => change({ weightUnit: unit })}
              >
                {unit}
              </Chip>
            ))}
          </ChipGroup>
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-3 items-start gap-3">
              {field("min", `Smallest (${draft.weightUnit})`, "decimal")}
              {field("max", `Largest (${draft.weightUnit})`, "decimal")}
              {field("step", "In steps of", "decimal")}
            </div>
            {choices ? (
              <p className="text-body-sm text-fg-secondary">
                Customers can pick {choices}.
              </p>
            ) : null}
          </div>
        </>
      ) : null}

      {draft.mode === "size" ? (
        <>
          <ChipGroup label="Type of size" error={problems.sizeList}>
            {sizeLists.map((one, index) => (
              <Chip
                key={one.id}
                type="radio"
                name="size-list"
                checked={one.id === draft.sizeListId}
                aria-invalid={
                  index === 0 && problems.sizeList ? true : undefined
                }
                onChange={() =>
                  change({ sizeListId: one.id, ticked: one.values })
                }
              >
                {one.name}
              </Chip>
            ))}
          </ChipGroup>
          {list ? (
            <ChipGroup label="Sizes" error={problems.ticked}>
              {list.values.map((label, index) => (
                <Chip
                  key={label}
                  type="checkbox"
                  checked={draft.ticked.includes(label)}
                  aria-invalid={
                    index === 0 && problems.ticked ? true : undefined
                  }
                  onChange={(event) =>
                    change({
                      ticked: list.values.filter((value) =>
                        value === label
                          ? event.target.checked
                          : draft.ticked.includes(value),
                      ),
                    })
                  }
                >
                  {label}
                </Chip>
              ))}
            </ChipGroup>
          ) : null}
        </>
      ) : null}

      <div className="@container">
        <div className="grid grid-cols-2 items-start gap-3 @3xl:grid-cols-4">
          {draft.mode === "weight" ? null : field("unit", "Unit, such as pack")}
          {field("brand", "Brand, optional")}
          {draft.mode === "none" ? (
            <>
              {field("mrp", "MRP (₹), optional", "decimal")}
              {field("barcode", "Barcode, optional", "numeric")}
            </>
          ) : null}
        </div>
      </div>
    </>
  );
}
