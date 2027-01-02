import { toPaise } from "@/lib/money";
import { uploadPhoto, type Photo } from "@/lib/shop/photos";
import { getSupabase } from "@/lib/supabase/client";

export type SizeRow = {
  price: string;
  mrp: string;
  inStock: boolean;
  photo: Photo | null;
};

/** The Add item form as typed. The price is per piece, for all sizes, or per kg or litre. */
export type Draft = {
  isCategory: boolean;
  name: string;
  brand: string;
  unit: string;
  mode: "none" | "size" | "weight";
  price: string;
  mrp: string;
  inStock: boolean;
  sizeListId: string | null;
  /** The ticked sizes, in the order of the list. */
  ticked: string[];
  samePrice: boolean;
  rows: Record<string, SizeRow>;
  weightUnit: "kg" | "litre";
  min: string;
  max: string;
  step: string;
};

export const emptyDraft: Draft = {
  isCategory: false,
  name: "",
  brand: "",
  unit: "piece",
  mode: "none",
  price: "",
  mrp: "",
  inStock: true,
  sizeListId: null,
  ticked: [],
  samePrice: true,
  rows: {},
  weightUnit: "kg",
  min: "",
  max: "",
  step: "0.25",
};

export const emptyRow: SizeRow = {
  price: "",
  mrp: "",
  inStock: true,
  photo: null,
};

/** What is filled in for a size. A shop can name a size "constructor", which every object has. */
export function rowOf(rows: Draft["rows"], label: string): SizeRow {
  return Object.hasOwn(rows, label) ? rows[label] : emptyRow;
}

type Size = {
  label: string;
  selling_price: number;
  mrp: number | null;
  in_stock: boolean;
  photo: Photo | null;
};

/** What the database functions take, with prices in paise. Photos are uploaded later. */
export type NewItem =
  | { type: "category"; name: string }
  | {
      type: "product";
      name: string;
      brand: string;
      in_stock: boolean;
      prices:
        | { unit: string; selling_price: number; mrp: number | null }
        | { unit: string; size_template_id: string; sizes: Size[] }
        | {
            weight: {
              unit: "kg" | "litre";
              price_per_unit: number;
              min_qty: number;
              max_qty: number;
              step: number;
            };
          };
    };

/** Messages by field. The fields of a size are "price M" and "mrp M". */
export type Problems = Record<string, string>;

/** Amounts are whole thousandths here, so 0.1 + 0.2 stays exact. */
export function toThousandths(text: string): number | null {
  const match = /^(\d{1,4})(?:\.(\d{1,3}))?$/.exec(text.trim());
  if (!match) return null;
  return (
    Number(match[1]) * 1000 + Number((match[2] ?? "").padEnd(3, "0")) || null
  );
}

/** Turns the form into an item to save, or says what is wrong with which field. */
export function checkDraft(
  draft: Draft,
  photoCount: number,
):
  | { item: NewItem; problems?: undefined }
  | { problems: Problems; item?: undefined } {
  const problems: Problems = {};

  function price(field: string, text: string): number | null {
    if (!text.trim()) return null;
    const paise = toPaise(text);
    if (paise === null)
      problems[field] = "Enter an amount such as 299 or 299.50.";
    return paise;
  }
  function amount(field: string, text: string): number {
    const thousandths = toThousandths(text);
    if (thousandths === null)
      problems[field] = "Enter an amount such as 1 or 0.5.";
    return thousandths ?? 0;
  }

  const name = draft.name.trim();
  if (!name) problems.name = "Enter a name.";
  let item: NewItem = { type: "category", name };

  if (!draft.isCategory) {
    if (photoCount === 0) problems.photos = "Add at least one photo.";
    const unit = draft.unit.trim();
    if (!unit && draft.mode !== "weight")
      problems.unit = "Enter a unit, such as piece or pack.";
    const usesPrice = draft.mode !== "size" || draft.samePrice;
    const selling = usesPrice ? price("price", draft.price) : null;
    const mrp =
      usesPrice && draft.mode !== "weight" ? price("mrp", draft.mrp) : null;
    const product = {
      type: "product" as const,
      name,
      brand: draft.brand.trim(),
    };

    if (draft.mode === "size") {
      if (!draft.sizeListId) problems.sizeList = "Pick a type of size.";
      else if (draft.ticked.length === 0)
        problems.ticked = "Tick at least one size.";

      const sizes = draft.ticked.map((label): Size => {
        const row = rowOf(draft.rows, label);
        const field = `price ${label}`;
        const rowPrice = price(field, row.price) ?? selling;
        const rowMrp = price(`mrp ${label}`, row.mrp) ?? mrp;
        if (!row.price.trim() && !(draft.samePrice && draft.price.trim())) {
          problems[draft.samePrice ? "price" : field] = "Enter the price.";
        }
        return {
          label,
          selling_price: rowPrice ?? 0,
          mrp: rowMrp,
          in_stock: row.inStock,
          photo: row.photo,
        };
      });
      item = {
        ...product,
        in_stock: true,
        prices: { unit, size_template_id: draft.sizeListId ?? "", sizes },
      };
    } else {
      if (!draft.price.trim()) problems.price = "Enter the price.";
      if (draft.mode === "none") {
        item = {
          ...product,
          in_stock: draft.inStock,
          prices: { unit, selling_price: selling ?? 0, mrp },
        };
      } else {
        const min = amount("min", draft.min);
        const max = amount("max", draft.max);
        const step = amount("step", draft.step);
        if (!problems.min && !problems.max && max < min) {
          problems.max = "This can't be less than the smallest amount.";
        }
        item = {
          ...product,
          in_stock: draft.inStock,
          prices: {
            weight: {
              unit: draft.weightUnit,
              price_per_unit: selling ?? 0,
              min_qty: min / 1000,
              max_qty: max / 1000,
              step: step / 1000,
            },
          },
        };
      }
    }
  }

  return Object.keys(problems).length > 0 ? { problems } : { item };
}

/** What customers can pick, such as "0.5, 0.75, 1 … 5 kg". Null until the amounts make sense. */
export function weightChoices({
  min,
  max,
  step,
  weightUnit,
}: Pick<Draft, "min" | "max" | "step" | "weightUnit">): string | null {
  const [from, to, by] = [min, max, step].map(toThousandths);
  if (!from || !to || !by || to < from) return null;
  const steps = Math.floor((to - from) / by);
  const choice = (index: number) => String((from + index * by) / 1000);
  const shown = Array.from({ length: Math.min(steps + 1, 3) }, (_, index) =>
    choice(index),
  );
  const last =
    steps > 3 ? ` … ${choice(steps)}` : steps === 3 ? `, ${choice(3)}` : "";
  return `${shown.join(", ")}${last} ${weightUnit}`;
}

type Place = { shopId: string; parentId: string | null; newId: string };

type SavedItem = { id: string; name: string };

/**
 * Makes the function that saves one new item. When it fails, call it again, with or
 * without changes. changesLost: an earlier try did arrive, so the changes are not saved.
 */
export function newItemSaver(place: Place) {
  let sent: string | undefined;

  return async (item: NewItem, photos: Photo[]) => {
    const details = JSON.stringify([item, photos]);
    // A try without an answer may still have arrived. The database would then give back
    // that first version, and the seller would think that the changes are saved.
    if (sent && sent !== details) {
      const earlier = await findItem(place.newId);
      if (earlier) return { ...earlier, changesLost: true };
    }
    sent = details;
    return { ...(await saveNewItem(place, item, photos)), changesLost: false };
  };
}

async function findItem(id: string): Promise<SavedItem | null> {
  const { data } = await getSupabase()
    .from("catalog_node")
    .select("id, name")
    .eq("id", id)
    .maybeSingle()
    .throwOnError();
  return data;
}

/** Adds the item at the bottom of its level. */
async function saveNewItem(
  place: Place,
  item: NewItem,
  photos: Photo[],
): Promise<SavedItem> {
  const details = await uploadDetails(place.shopId, item, photos);
  const { data } = await getSupabase()
    .rpc(item.type === "category" ? "add_category" : "add_product", {
      shop_id: place.shopId,
      parent_id: place.parentId,
      // The same id on every try, so a double tap adds one item.
      new_id: place.newId,
      ...details,
      ...(item.type === "product" && { in_stock: item.in_stock }),
    })
    .throwOnError();
  return data as SavedItem;
}

/** Uploads the photos, and gives the details as the add and edit functions take them. */
export async function uploadDetails(
  shopId: string,
  item: NewItem,
  photos: Photo[],
) {
  const upload = (photo: Photo) => uploadPhoto(shopId, photo);
  const images = await Promise.all(photos.map(upload));
  if (item.type === "category") {
    return { name: item.name, image_url: images[0] ?? null };
  }

  const { prices } = item;
  const sizes =
    "sizes" in prices
      ? await Promise.all(
          prices.sizes.map(async ({ photo, ...size }) => ({
            ...size,
            image_url: photo ? await upload(photo) : null,
          })),
        )
      : undefined;
  return {
    name: item.name,
    brand: item.brand,
    image_urls: images,
    ...prices,
    ...(sizes && { sizes }),
  };
}
