import { isCartEmpty } from "@/lib/customer/cart";

/** The pages this tab has shown. TypeScript does not know it yet. */
type Navigation = {
  currentEntry: { index: number } | null;
  entries: () => { url: string | null }[];
};

const addressOf = ({ pathname, search }: Pick<URL, "pathname" | "search">) =>
  pathname + search;

/**
 * Goes back to the last page that fits. Only pages of Ezyo count, so nobody leaves the app.
 * False when there is none, and in an older browser, which can't tell: then nothing happens.
 */
function goTo(fits: (page: URL) => boolean): boolean {
  const { navigation } = window as { navigation?: Navigation };
  const here = navigation?.currentEntry?.index ?? 0;
  const earlier = navigation?.entries().slice(0, here).reverse() ?? [];
  const steps =
    earlier.findIndex(({ url }) => url !== null && fits(new URL(url))) + 1;
  if (steps > 0) window.history.go(-steps);
  return steps > 0;
}

/** Goes back to this page, if the person was there before. */
export const goBackTo = (address: string) =>
  goTo((page) => addressOf(page) === address);

/** Goes back to the page the person came from. Pages below one of `leaving` don't count. */
export function goBack(...leaving: string[]): boolean {
  const here = addressOf(window.location);
  return goTo((page) => {
    // Saving a form can leave the same page behind twice.
    if (addressOf(page) === here) return false;
    if (leaving.some((path) => page.pathname.startsWith(path))) return false;
    // After an order there is nothing left to see in the cart.
    const cart = /^\/shops\/([^/]+)\/(cart|checkout)$/.exec(page.pathname);
    return !cart || !isCartEmpty(cart[1]);
  });
}
