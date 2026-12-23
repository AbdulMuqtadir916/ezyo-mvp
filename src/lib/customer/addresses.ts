import { getSupabase } from "@/lib/supabase/client";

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
  return { all, chosen: pickChosen(all, readChosenId()) };
}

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
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Storage can be blocked. The first address is used then.
  }
}

function readChosenId() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}
