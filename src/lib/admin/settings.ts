import { getSupabase } from "@/lib/supabase/client";

/** The rows of app_setting that have a field on the screen. */
export const SETTINGS = [
  {
    key: "order_accept_timeout_min",
    label: "Minutes for a shop to answer an order",
    kind: "minutes",
  },
  {
    key: "customer_confirm_timeout_min",
    label: "Minutes for a customer to confirm a changed order",
    kind: "minutes",
  },
  { key: "ezyo_upi_id", label: "UPI ID of Ezyo", kind: "upi" },
  { key: "ezyo_upi_name", label: "Name on that account", kind: "text" },
] as const;

type Setting = (typeof SETTINGS)[number];
export type SettingKey = Setting["key"];
export type Settings = Record<SettingKey, string>;

export async function loadAppSettings(): Promise<Settings> {
  const { data } = await getSupabase()
    .from("app_setting")
    .select("key, value")
    .throwOnError();
  const values = Object.fromEntries(data.map(({ key, value }) => [key, value]));
  return Object.fromEntries(
    SETTINGS.map(({ key }) => [key, (values[key] as string) ?? ""]),
  ) as Settings;
}

export function settingProblem(
  kind: Setting["kind"],
  value: string,
): string | undefined {
  const text = value.trim();
  switch (kind) {
    case "minutes":
      return /^[1-9]\d{0,2}$/.test(text)
        ? undefined
        : "Enter whole minutes, from 1 to 999.";
    case "upi":
      return /^[\w.-]+@[\w.-]+$/.test(text)
        ? undefined
        : "Enter a UPI ID such as name@bank.";
    case "text":
      return text ? undefined : "Enter a name.";
  }
}

/** Saves only what changed, so the activity log stays short. */
export async function saveAppSettings(settings: Settings, before: Settings) {
  for (const { key } of SETTINGS) {
    const value = settings[key].trim();
    if (value === before[key]) continue;
    await getSupabase()
      .from("app_setting")
      .update({ value })
      .eq("key", key)
      // Without a row back, nothing was saved, and this throws.
      .select("key")
      .single()
      .throwOnError();
  }
}
