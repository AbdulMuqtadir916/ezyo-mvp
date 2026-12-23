import { toPriceText } from "@/lib/money";
import type { Item, Size } from "@/lib/shop/catalogue";
import {
  emptyDraft,
  uploadDetails,
  type Draft,
  type NewItem,
} from "@/lib/shop/new-item";
import { savedPhoto, type Photo } from "@/lib/shop/photos";
import { getSupabase } from "@/lib/supabase/client";

/** The form filled in with an item, to change it or to make a copy of it. */
export function toForm(item: Item): { draft: Draft; photos: Photo[] } {
  const product = item.product_details;
  return {
    draft: {
      ...emptyDraft,
      name: item.name,
      isCategory: !product,
      ...(product && {
        brand: product.brand ?? "",
        unit: product.unit,
        mode: product.variant_mode,
        price: toPriceText(product.selling_price),
        mrp: toPriceText(product.mrp),
        inStock: product.in_stock,
        ...sizesToForm(product.size_variant),
      }),
      ...(product?.weight_config && {
        weightUnit: product.weight_config.unit,
        price: toPriceText(product.weight_config.price_per_unit),
        min: String(product.weight_config.min_qty),
        max: String(product.weight_config.max_qty),
        step: String(product.weight_config.step),
      }),
    },
    photos: item.image_urls.map(savedPhoto),
  };
}

function sizesToForm(sizes: Size[]): Partial<Draft> {
  if (sizes.length === 0) return {};
  const samePrice = sizes.every(
    (size) =>
      size.selling_price === sizes[0].selling_price &&
      size.mrp === sizes[0].mrp,
  );
  // A size without an MRP is saved with its price as MRP. Leave the field empty then, so
  // that the MRP follows when the price changes.
  const prices = (size: Size) => ({
    price: toPriceText(size.selling_price),
    mrp: size.mrp === size.selling_price ? "" : toPriceText(size.mrp),
  });
  return {
    sizeListId: sizes[0].size_template_id,
    ticked: sizes.map((size) => size.label),
    samePrice,
    ...(samePrice && prices(sizes[0])),
    rows: Object.fromEntries(
      sizes.map((size) => [
        size.label,
        {
          ...(samePrice ? { price: "", mrp: "" } : prices(size)),
          inStock: size.in_stock,
          photo: size.image_url ? savedPhoto(size.image_url) : null,
        },
      ]),
    ),
  };
}

/** Saves the whole form over an item. The stock stays as it is: setStock changes that. */
export async function saveEdit(
  shopId: string,
  id: string,
  item: NewItem,
  photos: Photo[],
): Promise<void> {
  const details = await uploadDetails(shopId, item, photos);
  await getSupabase()
    .rpc(item.type === "category" ? "edit_category" : "edit_product", {
      node_id: id,
      ...details,
    })
    .throwOnError();
}
