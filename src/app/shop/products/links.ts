/** The product list of one category, or of the top level. */
export function levelHref(categoryId: string | null) {
  return categoryId ? `/shop/products?in=${categoryId}` : "/shop/products";
}

export function addItemHref(categoryId: string | null) {
  return categoryId
    ? `/shop/products/new?in=${categoryId}`
    : "/shop/products/new";
}

/** The Add item form, filled in with this product. */
export function copyItemHref(item: { id: string; parent_id: string | null }) {
  const place = item.parent_id ? `in=${item.parent_id}&` : "";
  return `/shop/products/new?${place}copy=${item.id}`;
}

export function editItemHref(id: string) {
  return `/shop/products/edit?item=${id}`;
}
