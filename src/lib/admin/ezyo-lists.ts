import { toPaise, toPriceText } from "@/lib/money";
import { toThousandths, type Draft, type Problems } from "@/lib/shop/new-item";
import type { MoveTarget } from "@/lib/shop/manage";
import { deleteUnusedPhotos, uploadPhoto, type Photo } from "@/lib/shop/photos";
import { getSupabase } from "@/lib/supabase/client";

/** A category in a list of Ezyo. */
export type ListCategory = {
  id: string;
  parent_id: string | null;
  name: string;
  image_urls: string[];
  depth: number;
  child_kind: "empty" | "categories" | "products";
  /** How many items are inside, at any depth, and how many of them are published. */
  items: number;
  published: number;
};

/** How an item is sold. The price is up to each shop. */
export type ListDetails = {
  brand: string | null;
  unit: string;
  variant_mode: "none" | "size" | "weight";
  mrp: number | null;
  barcode: string | null;
  size_template_id: string | null;
  sizes: string[];
  min_qty: number | null;
  max_qty: number | null;
  step: number | null;
};

export type ListItem = {
  id: string;
  name: string;
  image_urls: string[];
  published_at: string | null;
  list_item: ListDetails;
};

// Reading ------------------------------------------------------------------------

/** How many items each kind of shop has. Kinds without a list are not in it. */
export async function loadListSizes() {
  const { data } = await getSupabase().rpc("list_sizes").throwOnError();
  return data as {
    shop_category_id: string;
    items: number;
    published: number;
  }[];
}

/** All categories of a list, enough to work out any path. */
export async function loadListCategories(listId: string) {
  const { data } = await getSupabase()
    .rpc("list_categories", { shop_category_id: listId })
    .throwOnError();
  return data as ListCategory[];
}

/** The ids of one level in order, and what its items are. */
export async function loadListLevel(listId: string, parentId: string | null) {
  const level = getSupabase()
    .from("list_node")
    .select(
      `id, name, image_urls, published_at, list_item(
        brand, unit, variant_mode, mrp, barcode, size_template_id, sizes, min_qty, max_qty, step
      )`,
    )
    .eq("shop_category_id", listId)
    .order("sort_order");
  const { data } = await (
    parentId ? level.eq("parent_id", parentId) : level.is("parent_id", null)
  ).throwOnError();
  // A category has no list_item.
  return data as unknown as (Omit<ListItem, "list_item"> & {
    list_item: ListDetails | null;
  })[];
}

/** Another item of the list with this name, and the category it is in. */
export async function findSameName(
  listId: string,
  name: string,
  exceptId: string,
): Promise<{ name: string; place: string } | null> {
  const { data } = await getSupabase()
    .from("list_node")
    .select("name, parent_id")
    .eq("shop_category_id", listId)
    .eq("node_type", "product")
    .neq("id", exceptId)
    // The name itself, in capitals or not.
    .ilike("name", name.trim().replace(/[\\%_]/g, "\\$&"))
    .limit(1)
    .throwOnError();
  const [same] = data;
  if (!same) return null;
  if (!same.parent_id) return { name: same.name, place: "the top level" };
  const { data: parent } = await getSupabase()
    .from("list_node")
    .select("name")
    .eq("id", same.parent_id)
    .maybeSingle()
    .throwOnError();
  return { name: same.name, place: parent?.name ?? "the list" };
}

// The form -------------------------------------------------------------------------

/** An item as typed. */
export type ItemDraft = Pick<
  Draft,
  | "name"
  | "brand"
  | "unit"
  | "mode"
  | "mrp"
  | "sizeListId"
  | "ticked"
  | "weightUnit"
  | "min"
  | "max"
  | "step"
> & { barcode: string };

const EMPTY: ItemDraft = {
  name: "",
  brand: "",
  unit: "piece",
  mode: "none",
  mrp: "",
  barcode: "",
  sizeListId: null,
  ticked: [],
  weightUnit: "kg",
  min: "",
  max: "",
  step: "0.25",
};

export function toItemDraft({ name, list_item: item }: ListItem): ItemDraft {
  const amount = (value: number | null) => (value === null ? "" : `${value}`);
  return {
    ...EMPTY,
    name,
    brand: item.brand ?? "",
    unit: item.unit,
    mode: item.variant_mode,
    mrp: toPriceText(item.mrp),
    barcode: item.barcode ?? "",
    sizeListId: item.size_template_id,
    ticked: item.sizes,
    ...(item.variant_mode === "weight" && {
      weightUnit: item.unit === "litre" ? "litre" : "kg",
      min: amount(item.min_qty),
      max: amount(item.max_qty),
      step: amount(item.step),
    }),
  };
}

/** The next item is sold in the same way, but it has another name, brand, MRP and barcode. */
export const nextDraft = (draft: ItemDraft): ItemDraft => ({
  ...draft,
  name: "",
  brand: "",
  mrp: "",
  barcode: "",
});

/** For the first new item of a level: like the last one that is there. */
export const draftAfter = (last: ListItem | undefined): ItemDraft =>
  last ? nextDraft(toItemDraft(last)) : EMPTY;

/** What the database takes, or what is wrong with which field. */
export function checkItemDraft(
  draft: ItemDraft,
):
  | { details: Partial<ListDetails>; problems?: undefined }
  | { problems: Problems; details?: undefined } {
  const problems: Problems = {};
  const amount = (field: "min" | "max" | "step") => {
    const thousandths = toThousandths(draft[field]);
    if (thousandths === null)
      problems[field] = "Enter an amount such as 1 or 0.5.";
    return (thousandths ?? 0) / 1000;
  };

  if (!draft.name.trim()) problems.name = "Enter a name.";
  let details: Partial<ListDetails> = {
    brand: draft.brand.trim() || null,
    unit: draft.unit.trim(),
    variant_mode: draft.mode,
  };

  if (draft.mode === "weight") {
    const [min_qty, max_qty, step] = [
      amount("min"),
      amount("max"),
      amount("step"),
    ];
    if (!problems.min && !problems.max && max_qty < min_qty) {
      problems.max = "This can't be less than the smallest amount.";
    }
    details = { ...details, unit: draft.weightUnit, min_qty, max_qty, step };
  } else {
    if (!details.unit) problems.unit = "Enter a unit, such as piece or pack.";
    if (draft.mode === "size") {
      if (!draft.sizeListId) problems.sizeList = "Pick a type of size.";
      else if (draft.ticked.length === 0)
        problems.ticked = "Tick at least one size.";
      details = {
        ...details,
        size_template_id: draft.sizeListId,
        sizes: draft.ticked,
      };
    } else {
      const mrp = draft.mrp.trim() ? toPaise(draft.mrp) : null;
      if (draft.mrp.trim() && mrp === null)
        problems.mrp = "Enter an amount such as 299 or 299.50.";
      const barcode = draft.barcode.replace(/\s/g, "") || null;
      if (barcode && !/^(\d{8}|\d{12,14})$/.test(barcode))
        problems.barcode = "A barcode has 8, 12, 13 or 14 digits.";
      details = { ...details, mrp, barcode };
    }
  }
  return Object.keys(problems).length > 0 ? { problems } : { details };
}

/** "0.5 to 5 kg, in steps of 0.25", "S, M, L" or "pack, MRP ₹45" */
export function howItIsSold(
  item: Omit<ListDetails, "brand" | "mrp" | "barcode" | "size_template_id"> &
    Partial<Pick<ListDetails, "mrp">>,
): string {
  switch (item.variant_mode) {
    case "weight":
      return `${item.min_qty} to ${item.max_qty} ${item.unit}, in steps of ${item.step}`;
    case "size":
      return item.sizes.join(", ");
    default:
      return item.mrp
        ? `${item.unit}, MRP ₹${toPriceText(item.mrp)}`
        : item.unit;
  }
}

/** "24 items, 3 drafts" */
export function countLine({
  items,
  published,
}: Pick<ListCategory, "items" | "published">) {
  if (items === 0) return "No items yet";
  const all = `${items} ${items === 1 ? "item" : "items"}`;
  const drafts = items - published;
  if (drafts === 0) return `${all}, published`;
  if (published === 0)
    return items === 1 ? "1 item, a draft" : `${all}, all drafts`;
  return `${all}, ${drafts} ${drafts === 1 ? "draft" : "drafts"}`;
}

// Changing --------------------------------------------------------------------------

/** One database function call. It throws what the person should read. */
async function call(name: string, details: Record<string, unknown>) {
  const { data } = await getSupabase().rpc(name, details).throwOnError();
  return data as unknown;
}

type NewNode = {
  id: string;
  listId: string;
  parentId: string | null;
  name: string;
  /** Without it, it is a category. */
  details?: Partial<ListDetails>;
  photos?: Photo[];
};

/**
 * Makes the function that adds one item or category. Call it again when it fails, also with
 * changes: an earlier try may have arrived, and then the database keeps what that one had.
 */
export function listNodeAdder() {
  let tried: string | undefined;

  return async (node: NewNode) => {
    const { id, listId, parentId, name, details, photos = [] } = node;
    const image_urls = await uploadAll(photos);
    const isAgain = tried === id;
    tried = id;
    const place = { shop_category_id: listId, parent_id: parentId, new_id: id };
    await (details
      ? call("add_list_item", { ...place, name, details, image_urls })
      : call("add_list_category", {
          ...place,
          name,
          image_url: image_urls[0] ?? null,
        }));
    if (isAgain) await editNode(id, name, image_urls, details);
  };
}

const uploadAll = (photos: Photo[]) =>
  Promise.all(photos.map((photo) => uploadPhoto("ezyo", photo)));

const editNode = (
  id: string,
  name: string,
  image_urls?: string[],
  details?: Partial<ListDetails>,
) =>
  call("edit_list_node", {
    node_id: id,
    name,
    image_urls: image_urls ?? null,
    details: details ?? null,
  });

/** Without photos, they stay as they are. */
export async function saveListNode(
  before: { id: string; image_urls: string[] },
  name: string,
  details?: Partial<ListDetails>,
  photos?: Photo[],
) {
  const paths = photos && (await uploadAll(photos));
  await editNode(before.id, name, paths, details);
  if (paths) {
    void deleteUnusedPhotos(
      before.image_urls.filter((path) => !paths.includes(path)),
    );
  }
}

/** An item, or everything in a category. */
export const publishList = (id: string, published: boolean) =>
  call("publish_list", { node_id: id, published });

export const loadListMoveTargets = async (id: string) =>
  (await call("list_move_targets", { node_id: id })) as MoveTarget[];

export const moveListNode = (id: string, parentId: string | null) =>
  call("move_list_node", { node_id: id, new_parent_id: parentId });

/** ids is the whole level, from top to bottom. */
export const saveListOrder = (
  listId: string,
  parentId: string | null,
  ids: string[],
) =>
  call("reorder_list_level", {
    shop_category_id: listId,
    parent_id: parentId,
    node_ids: ids,
  });

export async function deleteListNode(node: {
  id: string;
  image_urls: string[];
}) {
  await call("delete_list_node", { node_id: node.id });
  void deleteUnusedPhotos(node.image_urls);
}

type Reloaded = {
  saved: ItemDraft;
  now: ItemDraft;
  /** What the last save sent. */
  sent?: ItemDraft;
};

/** Takes over what is new in the loaded list. A field the person has changed since then stays. */
export function takeOverNew(
  draft: ItemDraft,
  { saved, now, sent }: Reloaded,
): ItemDraft {
  const isSame = (a: unknown, b: unknown) =>
    JSON.stringify(a) === JSON.stringify(b);
  const isNew = ([name, value]: [string, unknown]) => {
    const key = name as keyof ItemDraft;
    return (
      !isSame(value, saved[key]) &&
      (isSame(draft[key], saved[key]) ||
        (sent !== undefined && isSame(draft[key], sent[key])))
    );
  };
  return {
    ...draft,
    ...Object.fromEntries(Object.entries(now).filter(isNew)),
  };
}
