/** Reads what a seller typed, such as "1,299.50", as paise. Null when it is not a price above zero. */
export function toPaise(text: string): number | null {
  const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(text.replace(/[\s,₹]/g, ""));
  if (!match) return null;
  const paise =
    Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return paise > 0 ? paise : null;
}

/** For filling in a price field: 129950 becomes "1299.50" and 4000 becomes "40". */
export function toPriceText(paise: number | null): string {
  return paise === null ? "" : (paise / 100).toFixed(2).replace(/\.00$/, "");
}

const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  trailingZeroDisplay: "stripIfInteger",
});

/** 129950 becomes "₹1,299.50" and 4000 becomes "₹40". */
export function formatPaise(paise: number): string {
  return rupees.format(paise / 100);
}
