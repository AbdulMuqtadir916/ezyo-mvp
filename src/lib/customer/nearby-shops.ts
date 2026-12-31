import { getSupabase } from "@/lib/supabase/client";

export type NearbyShop = {
  id: string;
  name: string;
  /** The name of the kind of shop. */
  category: string;
  category_id: string;
  category_image_url: string | null;
  category_sort_order: number;
  category_is_hidden: boolean;
  category_find_words: string[];
  distance_km: number;
  is_open: boolean;
  /** Money is in paise. */
  min_order_value: number | null;
  delivery_fee: number;
  free_delivery_above: number | null;
};

type Place = { lat: number; lng: number };

/** The shops that deliver to this place: open ones first, then the nearest. */
export async function loadNearbyShops({ lat, lng }: Place) {
  const { data } = await getSupabase()
    .rpc("nearby_shops", { lat, lng })
    .throwOnError();
  return data as NearbyShop[];
}

/** 0.348 becomes "350 m" and 1.24 becomes "1.2 km". */
export function formatDistance(km: number): string {
  const metres = Math.round(km * 100) * 10;
  if (metres < 1000) return `${Math.max(metres, 10)} m`;
  return `${km.toFixed(1)} km`;
}
