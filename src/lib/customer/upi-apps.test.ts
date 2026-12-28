import { expect, it } from "vitest";
import { appLink, phoneOf, UPI_APPS } from "./upi-apps";

it("only opens the app, without a payment", () => {
  expect(UPI_APPS.map((app) => appLink(app, "iphone"))).toEqual([
    "phonepe://",
    "gpay://",
    "paytmmp://",
  ]);
  expect(UPI_APPS.map((app) => appLink(app, "android"))).toEqual([
    "intent://#Intent;scheme=phonepe;package=com.phonepe.app;end",
    "intent://#Intent;scheme=tez;package=com.google.android.apps.nbu.paisa.user;end",
    "intent://#Intent;scheme=paytmmp;package=net.one97.paytm;end",
  ]);
});

it("tells phones from computers", () => {
  expect(phoneOf("Mozilla/5.0 (Linux; Android 16; Pixel 7)")).toBe("android");
  expect(phoneOf("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)")).toBe("iphone");
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)";
  expect(phoneOf(mac, 5)).toBe("iphone");
  expect(phoneOf(mac)).toBeNull();
});
