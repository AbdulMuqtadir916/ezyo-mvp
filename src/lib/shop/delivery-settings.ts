import { pinProblem, type Pin } from "@/lib/customer/new-address";
import { toPaise, toPriceText } from "@/lib/money";
import { splitPhone, toInternationalPhone } from "@/lib/phone";
import { getSupabase } from "@/lib/supabase/client";
import type { PaymentMethod } from "./orders";
import {
  deleteUnusedPhotos,
  savedPhoto,
  uploadPhoto,
  type Photo,
} from "./photos";

export const DAYS = [
  { day: "mon", name: "Monday" },
  { day: "tue", name: "Tuesday" },
  { day: "wed", name: "Wednesday" },
  { day: "thu", name: "Thursday" },
  { day: "fri", name: "Friday" },
  { day: "sat", name: "Saturday" },
  { day: "sun", name: "Sunday" },
] as const;
export type Day = (typeof DAYS)[number]["day"];

/** Opens and closes, such as ["09:00", "21:00"]. Closing earlier means after midnight. */
export type Period = [opens: string, closes: string];
/** A day without periods is closed. */
export type Hours = Record<Day, Period[]>;

const FARTHEST_KM = 100;

type SettingsRow = {
  lat: number;
  lng: number;
  address: string;
  opening_hours: Partial<Hours>;
  delivery_radius_km: number;
  min_order_value: number | null;
  delivery_fee: number;
  free_delivery_above: number | null;
  accepted_payment_methods: PaymentMethod[];
  upi_phone: string | null;
  upi_id: string | null;
  upi_qr_url: string | null;
};

/** What is in the form: text as the owner typed it. */
export type SettingsForm = {
  hours: Hours;
  radius: string;
  minimum: string;
  fee: string;
  freeAbove: string;
  methods: PaymentMethod[];
  /** With the country code in front, as the phone field gives it. */
  upiPhone: string;
  upiId: string;
  qr: Photo | null;
  address: string;
  pin: Pin;
};
export type SettingsErrors = Partial<
  Record<
    | Day
    | "radius"
    | "minimum"
    | "fee"
    | "freeAbove"
    | "methods"
    | "upiPhone"
    | "upi"
    | "address"
    | "pin",
    string
  >
>;

export async function loadSettings(shopId: string): Promise<SettingsForm> {
  const { data } = await getSupabase()
    .from("shop")
    .select(
      "lat, lng, address, opening_hours, delivery_radius_km, min_order_value, delivery_fee, free_delivery_above, accepted_payment_methods, upi_phone, upi_id, upi_qr_url",
    )
    .eq("id", shopId)
    .single()
    .throwOnError();
  const row = data as SettingsRow;
  return {
    hours: Object.fromEntries(
      DAYS.map(({ day }) => [day, row.opening_hours[day] ?? []]),
    ) as Hours,
    radius: row.delivery_radius_km > 0 ? String(row.delivery_radius_km) : "",
    minimum: toPriceText(row.min_order_value),
    fee: toPriceText(row.delivery_fee),
    freeAbove: toPriceText(row.free_delivery_above),
    methods: row.accepted_payment_methods,
    upiPhone: row.upi_phone ?? "",
    upiId: row.upi_id ?? "",
    qr: row.upi_qr_url ? savedPhoto(row.upi_qr_url) : null,
    address: row.address,
    pin: { lat: row.lat, lng: row.lng, zoom: 17 },
  };
}

/** Of a day that is not in it, the shop is closed. */
export async function loadOpeningHours(
  shopId: string,
): Promise<Partial<Hours>> {
  const { data } = await getSupabase()
    .from("shop")
    .select("opening_hours")
    .eq("id", shopId)
    .single()
    .throwOnError();
  return data.opening_hours;
}

/** An amount that can be left out: null when it is, undefined when it is not an amount. */
function toOptionalPaise(text: string): number | null | undefined {
  if (/^\s*(0+(\.0*)?)?\s*$/.test(text)) return null;
  return toPaise(text) ?? undefined;
}

type SettingsToSave = Omit<SettingsRow, "upi_qr_url">;

/** The distance somebody typed, or null when a shop cannot deliver that far. */
export function toRadius(text: string): number | null {
  const km = Number(text.trim().replace(",", "."));
  return km >= 0.1 && km <= FARTHEST_KM ? km : null;
}

/** The settings to save, or what the owner still has to fix. */
export function checkSettings(
  form: SettingsForm,
):
  | { settings: SettingsToSave; errors?: undefined }
  | { settings?: undefined; errors: SettingsErrors } {
  const errors: SettingsErrors = {};
  for (const { day } of DAYS) {
    for (const [opens, closes] of form.hours[day]) {
      if (!opens || !closes) errors[day] = "Enter both times.";
      else if (opens === closes)
        errors[day] = "The opening and closing time are the same.";
    }
  }

  const radius = toRadius(form.radius);
  if (radius === null) {
    errors.radius = `Enter the distance in km, from 0.1 to ${FARTHEST_KM}.`;
  }

  const minimum = toOptionalPaise(form.minimum);
  const fee = toOptionalPaise(form.fee);
  const freeAbove = toOptionalPaise(form.freeAbove);
  const wrongAmount = "Enter an amount, such as 100.";
  if (minimum === undefined) errors.minimum = wrongAmount;
  if (fee === undefined) errors.fee = wrongAmount;
  if (freeAbove === undefined) errors.freeAbove = wrongAmount;

  // Only the country code is an empty field.
  const hasPhone = splitPhone(form.upiPhone).number !== "";
  const upiPhone = hasPhone ? toInternationalPhone(form.upiPhone) : null;
  const upiId = form.upiId.trim();
  if (form.methods.length === 0) errors.methods = "Choose at least one.";
  if (form.methods.includes("upi")) {
    if (hasPhone && !upiPhone?.startsWith("+91")) {
      errors.upiPhone = "Enter an Indian mobile number with 10 digits.";
    }
    if (upiId && !/^[\w.-]+@[\w.-]+$/.test(upiId)) {
      errors.upi = "Enter a UPI ID such as name@bank.";
    }
    if (!hasPhone && !upiId && !form.qr) {
      errors.upiPhone = "Enter a phone number or UPI ID, or add your QR code.";
    }
  }

  const address = form.address.trim();
  if (!address) errors.address = "Enter the address of the shop.";
  const pin = pinProblem(form.pin);
  if (pin) errors.pin = pin;

  if (
    radius === null ||
    minimum === undefined ||
    fee === undefined ||
    freeAbove === undefined ||
    Object.keys(errors).length > 0
  ) {
    return { errors };
  }
  return {
    settings: {
      lat: form.pin.lat,
      lng: form.pin.lng,
      address,
      opening_hours: Object.fromEntries(
        Object.entries(form.hours).filter(([, periods]) => periods.length > 0),
      ),
      // The database keeps two digits.
      delivery_radius_km: Math.round(radius * 100) / 100,
      min_order_value: minimum,
      delivery_fee: fee ?? 0,
      free_delivery_above: freeAbove,
      accepted_payment_methods: form.methods,
      upi_phone: upiPhone,
      upi_id: upiId || null,
    },
  };
}

/**
 * Saves everything in one go. oldQr is the code that was saved until now. Gives back the
 * one that is saved now, so that the next save can delete it.
 */
export async function saveSettings(
  shopId: string,
  settings: SettingsToSave,
  qr: Photo | null,
  oldQr: Photo | null,
): Promise<Photo | null> {
  const path = qr ? await uploadPhoto(shopId, qr, "upi/") : null;
  await getSupabase()
    .from("shop")
    .update({ ...settings, upi_qr_url: path })
    .eq("id", shopId)
    // Without a row back, nothing was saved, and this throws.
    .select("id")
    .single()
    .throwOnError();
  if (oldQr && "path" in oldQr && oldQr.path !== path) {
    void deleteUnusedPhotos([oldQr.path]);
  }
  return path ? savedPhoto(path) : null;
}
