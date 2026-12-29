export type Phone = "android" | "iphone";

type UpiApp = {
  id: string;
  name: string;
  /** What its links start with. */
  scheme: Record<Phone, string>;
  /** The app on Google Play. */
  androidId: string;
};

export const UPI_APPS: [UpiApp, ...UpiApp[]] = [
  {
    id: "phonepe",
    name: "PhonePe",
    scheme: { android: "phonepe", iphone: "phonepe" },
    androidId: "com.phonepe.app",
  },
  {
    id: "gpay",
    name: "Google Pay",
    scheme: { android: "tez", iphone: "gpay" },
    androidId: "com.google.android.apps.nbu.paisa.user",
  },
  {
    id: "paytm",
    name: "Paytm",
    scheme: { android: "paytmmp", iphone: "paytmmp" },
    androidId: "net.one97.paytm",
  },
];

/** Null on a computer, where no UPI app can open. */
export function phoneOf(userAgent: string, touchPoints = 0): Phone | null {
  if (/android/i.test(userAgent)) return "android";
  // An iPad says that it is a Mac, but a Mac has no touch screen.
  const isIpad = /macintosh/i.test(userAgent) && touchPoints > 1;
  return isIpad || /iphone|ipad|ipod/i.test(userAgent) ? "iphone" : null;
}

/**
 * Opens the app and nothing more. Never put a payment in it: the apps decline those
 * (ADR-026). When Android can't open the app this way, it shows the app on Google Play,
 * where it can be opened or installed.
 */
export function appLink({ scheme, androidId }: UpiApp, phone: Phone): string {
  return phone === "android"
    ? `intent://#Intent;scheme=${scheme.android};package=${androidId};end`
    : `${scheme.iphone}://`;
}
