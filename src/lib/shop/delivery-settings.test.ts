import { afterEach, expect, test, vi } from "vitest";
import {
  checkSettings,
  type Hours,
  type SettingsForm,
} from "./delivery-settings";

afterEach(() => vi.unstubAllGlobals());

const hours: Hours = {
  mon: [
    ["09:00", "13:00"],
    ["16:00", "21:00"],
  ],
  tue: [["18:00", "02:00"]],
  wed: [],
  thu: [],
  fri: [],
  sat: [],
  sun: [],
};
const form: SettingsForm = {
  hours,
  radius: "2.5",
  minimum: "100",
  fee: "20",
  freeAbove: "499.50",
  methods: ["cash"],
  upiPhone: "",
  upiId: "",
  qr: null,
  address: " Test street 1 ",
  pin: { lat: 17.4, lng: 78.4, zoom: 17 },
};
const errorsOf = (part: Partial<SettingsForm>) =>
  checkSettings({ ...form, ...part }).errors;

test("saves the form in the units of the database, without closed days", () => {
  expect(checkSettings(form).settings).toEqual({
    lat: 17.4,
    lng: 78.4,
    address: "Test street 1",
    opening_hours: { mon: hours.mon, tue: hours.tue },
    delivery_radius_km: 2.5,
    min_order_value: 10000,
    delivery_fee: 2000,
    free_delivery_above: 49950,
    accepted_payment_methods: ["cash"],
    upi_phone: null,
    upi_id: null,
  });
});

test("an empty amount and a zero are both none", () => {
  for (const none of ["", " ", "0", "0.00"]) {
    expect(
      checkSettings({ ...form, minimum: none, fee: none, freeAbove: none })
        .settings,
    ).toMatchObject({
      min_order_value: null,
      delivery_fee: 0,
      free_delivery_above: null,
    });
  }
});

test("asks for amounts and a distance that make sense", () => {
  expect(errorsOf({ minimum: "-5", fee: "ten", freeAbove: "1.234" })).toEqual({
    minimum: "Enter an amount, such as 100.",
    fee: "Enter an amount, such as 100.",
    freeAbove: "Enter an amount, such as 100.",
  });
  for (const radius of ["", "0", "-1", "far", "101"]) {
    expect(errorsOf({ radius })).toHaveProperty("radius");
  }
});

test("asks for both times of a day", () => {
  expect(
    errorsOf({
      hours: { ...hours, mon: [["09:00", ""]], tue: [["09:00", "09:00"]] },
    }),
  ).toEqual({
    mon: "Enter both times.",
    tue: "The opening and closing time are the same.",
  });
});

test("UPI needs a phone number, an ID or a QR code, and one way to pay has to be on", () => {
  const qr = { id: "1", preview: "", path: "shop/upi/1.jpg" };
  expect(errorsOf({ methods: [] })).toHaveProperty("methods");
  expect(errorsOf({ methods: ["upi"] })).toHaveProperty("upiPhone");
  expect(errorsOf({ methods: ["upi"], upiId: "no-at-sign" })).toHaveProperty(
    "upi",
  );
  expect(errorsOf({ methods: ["upi"], upiId: "shop@example" })).toBeUndefined();
  expect(errorsOf({ methods: ["upi"], qr })).toBeUndefined();
});

test("takes only an Indian number for UPI, and an empty phone field as none", () => {
  const upiPhoneOf = (upiPhone: string) =>
    checkSettings({
      ...form,
      methods: ["upi"],
      upiId: "shop@example",
      upiPhone,
    });
  expect(upiPhoneOf("+911234567890").settings?.upi_phone).toBe("+911234567890");
  expect(upiPhoneOf("+91").settings?.upi_phone).toBeNull();
  for (const wrong of ["+9112345", "+16505550101"]) {
    expect(upiPhoneOf(wrong).errors).toHaveProperty("upiPhone");
  }
  expect(
    errorsOf({ methods: ["upi"], upiPhone: "+911234567890" }),
  ).toBeUndefined();
});

test("a pin that was moved while zoomed out is refused", () => {
  expect(errorsOf({ pin: { ...form.pin, zoom: 12 } })).toHaveProperty("pin");
});
