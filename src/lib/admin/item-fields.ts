import { toSizes } from "@/lib/shop/size-list";
import { getSupabase } from "@/lib/supabase/client";

export const FIELD_TYPES = {
  text: "Text",
  number: "Number",
  choice: "Pick from a list",
  yes_no: "Yes or no",
  date: "Date",
} as const;

export type FieldType = keyof typeof FIELD_TYPES;

/** A detail of an item that a Super Admin added, such as an expiry date. */
export type ItemField = {
  id: string;
  /** Only for the ones that Ezyo needs itself. They cannot go away. */
  code: "gst_rate" | "hsn_code" | null;
  name: string;
  help_text: string | null;
  field_type: FieldType;
  choices: string[];
  /** The ones of choices that an item cannot newly get. */
  retired_choices: string[];
  for_all_shops: boolean;
  /** When it is not for all shops. */
  shop_category_ids: string[];
  show_to_customers: boolean;
  archived_at: string | null;
};

/** All of them in their order, with the archived ones at the end. */
export async function loadItemFields(): Promise<ItemField[]> {
  const { data } = await getSupabase()
    .from("item_field")
    .select(
      `id, code, name, help_text, field_type, choices, retired_choices, for_all_shops,
      show_to_customers, archived_at, kinds:item_field_category(shop_category_id)`,
    )
    .order("sort_order")
    .order("name")
    .throwOnError();
  const fields = data.map(({ kinds, ...field }) => ({
    ...field,
    shop_category_ids: kinds.map(({ shop_category_id }) => shop_category_id),
  })) as ItemField[];
  return fields.toSorted(
    (a, b) => Number(!!a.archived_at) - Number(!!b.archived_at),
  );
}

/** What the form has. */
export type FieldDraft = {
  name: string;
  helpText: string;
  type: FieldType;
  /** With commas, in their order. */
  choices: string;
  retired: string[];
  isForAll: boolean;
  categoryIds: string[];
  isShown: boolean;
};

/** Without a field, for a new one. */
export function toFieldDraft(field?: ItemField): FieldDraft {
  return {
    name: field?.name ?? "",
    helpText: field?.help_text ?? "",
    type: field?.field_type ?? "text",
    choices: field?.choices.join(", ") ?? "",
    retired: field?.retired_choices ?? [],
    isForAll: field?.for_all_shops ?? true,
    categoryIds: field?.shop_category_ids ?? [],
    isShown: field?.show_to_customers ?? false,
  };
}

/** "Mild, Hot,, mild" becomes ["Mild", "Hot"]. */
export const toChoices = toSizes;

/** What the server would refuse too. It also knows which names are taken. */
export function checkField(draft: FieldDraft, code: ItemField["code"] = null) {
  const choices = toChoices(draft.choices);
  const problems: Partial<Record<"name" | "choices" | "categories", string>> =
    {};
  if (!draft.name.trim()) problems.name = "Enter a name.";
  if (draft.type === "choice") {
    if (choices.length === 0) {
      problems.choices = "Enter at least one choice.";
    } else if (choices.every((choice) => draft.retired.includes(choice))) {
      problems.choices = "Keep at least one choice that is offered.";
    } else if (
      code === "gst_rate" &&
      !choices.every((choice) => /^\d{1,2}(\.\d{1,2})?%$/.test(choice))
    ) {
      problems.choices = "Write each GST rate as a number and %, such as 18%.";
    }
  }
  if (!draft.isForAll && draft.categoryIds.length === 0) {
    problems.categories = "Choose at least one kind of shop.";
  }
  return problems;
}

/** As the database wants it. */
export function toFieldRow(draft: FieldDraft) {
  const choices = draft.type === "choice" ? toChoices(draft.choices) : [];
  return {
    name: draft.name.trim(),
    help_text: draft.helpText.trim(),
    field_type: draft.type,
    choices,
    retired_choices: choices.filter((choice) => draft.retired.includes(choice)),
    for_all_shops: draft.isForAll,
    shop_category_ids: draft.isForAll ? [] : draft.categoryIds,
    show_to_customers: draft.isShown,
  };
}

/** Saving the same new one again changes it, so a lost answer does no harm. */
export async function addField(id: string, draft: FieldDraft) {
  await getSupabase()
    .rpc("add_item_field", { field: toFieldRow(draft), new_id: id })
    .throwOnError();
}

export async function editField(id: string, draft: FieldDraft) {
  await getSupabase()
    .rpc("edit_item_field", { field_id: id, field: toFieldRow(draft) })
    .throwOnError();
}

/** ids go from first to last. */
export async function saveFieldOrder(ids: string[]) {
  await getSupabase()
    .rpc("reorder_item_fields", { field_ids: ids })
    .throwOnError();
}

export async function archiveField(id: string, archived: boolean) {
  await getSupabase()
    .rpc("archive_item_field", { field_id: id, archived })
    .throwOnError();
}

export async function deleteField(id: string) {
  await getSupabase().rpc("delete_item_field", { field_id: id }).throwOnError();
}
