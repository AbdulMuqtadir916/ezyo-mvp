/** The product list of one category, or of the top level. */
export function levelHref(categoryId: string | null) {
  return categoryId ? `/shop/products?in=${categoryId}` : "/shop/products";
}

export function addItemHref(categoryId: string | null) {
  return categoryId
    ? `/shop/products/new?in=${categoryId}`
    : "/shop/products/new";
}
