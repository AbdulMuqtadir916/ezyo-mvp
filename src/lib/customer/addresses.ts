import { useSyncExternalStore } from "react";
import { readPhone, watchPhone, writePhone } from "@/lib/phone-storage";
import { getSupabase } from "@/lib/supabase/client";
import { forgetPlace } from "./place";

export type Address = {
  id: string;
  label: string;
  address: string;
  landmark: string | null;
  lat: number;
  lng: number;
};

const COLUMNS = "id, label, address, landmark, lat, lng";
const STORAGE_KEY = "ezyo.address";

/** The addresses of the person logged in, and the one to deliver to. */
export async function loadAddresses() {
  // The database only returns their own.
  const { data } = await getSupabase()
    .from("customer_address")
    .select(COLUMNS)
    .order("label")
    .order("id")
    .throwOnError();
  const all = data as Address[];
  return { all, chosen: pickChosen(all, readPhone(STORAGE_KEY)) };
}

/** For pages that depend on the address: another id means that another one was chosen. */
export const useChosenId = () =>
  useSyncExternalStore(
    watchPhone,
    () => readPhone(STORAGE_KEY),
    () => null,
  );

/** The address picked on this phone, or else the first one. */
export function pickChosen(all: Address[], id: string | null): Address | null {
  return all.find((one) => one.id === id) ?? all[0] ?? null;
}

export async function addAddress(
  profileId: string,
  address: Omit<Address, "id">,
) {
  const { data } = await getSupabase()
    .from("customer_address")
    .insert({ ...address, user_id: profileId })
    .select("id")
    .single()
    .throwOnError();
  chooseAddress((data as Pick<Address, "id">).id);
}

export function chooseAddress(id: string) {
  forgetPlace();
  writePhone(STORAGE_KEY, id);
}
