import { isId } from "./browse";

/** A page that is one step of an order, such as signing in, or the same page without one. */
export const onTheWay = (page: string, shopId: string | null) =>
  shopId ? `${page}?order=${shopId}` : page;

/** The shop whose order such a page is a step of. */
export function orderFrom(search: string | URLSearchParams): string | null {
  const shopId = new URLSearchParams(search).get("order");
  return shopId && isId(shopId) ? shopId : null;
}

export const checkoutOf = (shopId: string) => `/shops/${shopId}/checkout`;
