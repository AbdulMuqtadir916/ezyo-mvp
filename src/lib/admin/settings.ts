import { askServer } from "@/lib/ask-server";
import type { PartnerState } from "@/lib/riders/partner";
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
  {
    key: "rider_search_timeout_min",
    label: "Minutes to look for a rider",
    kind: "minutes",
  },
] as const;

type Setting = (typeof SETTINGS)[number];
export type SettingKey = Setting["key"];
/** Also the switches of the delivery partners, such as riders_borzo: "on" or "off". */
export type Settings = Record<SettingKey, string> & Record<string, string>;

/** The settings, and the delivery partners that can be switched on. */
export async function loadAppSettings() {
  const [{ data }, { partners }] = await Promise.all([
    getSupabase().from("app_setting").select("key, value").throwOnError(),
    askServer("/api/admin/riders") as Promise<{ partners: PartnerState[] }>,
  ]);
  const settings = Object.fromEntries([
    ...SETTINGS.map(({ key }) => [key, ""]),
    ...data.map(({ key, value }) => [key, value]),
  ]) as Settings;
  return { settings, partners };
}

export const switchOf = ({ id }: Pick<PartnerState, "id">) => `riders_${id}`;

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
  for (const [key, typed] of Object.entries(settings)) {
    const value = typed.trim();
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
