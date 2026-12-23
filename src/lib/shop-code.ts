const STORAGE_KEY = "ezyo.shop-code";

/** Same rule as the shop.code column. */
function isShopCode(value: string) {
  return (
    value.length >= 3 &&
    value.length <= 40 &&
    /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value)
  );
}

/** Keeps the code from a shop's ?shop=<code> link until the person logs in. */
export function rememberShopCode(search: string) {
  const code = new URLSearchParams(search).get("shop")?.trim().toLowerCase();
  if (!code || !isShopCode(code)) return;
  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch {
    // Storage can be blocked. Login still works, without the referral.
  }
}

export function getShopCode(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function forgetShopCode() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing was stored.
  }
}
