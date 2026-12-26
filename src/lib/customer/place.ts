import { useMemo, useSyncExternalStore } from "react";
import { readPhone, watchPhone, writePhone } from "@/lib/phone-storage";
import { addressAt } from "@/lib/places";
import type { Address } from "./addresses";
import type { Pin } from "./new-address";

/** A place someone picked on the map, to see which shops deliver there. It stays on this phone. */
export type Picked = {
  lat: number;
  lng: number;
  /** The street and area there. Empty when the map does not know them. */
  area: string;
};

/** Where to deliver: a saved address, or a picked place, which has no id. */
export type DeliveryPlace = Pick<
  Address,
  "label" | "address" | "lat" | "lng"
> & { id: string | null };

const STORAGE_KEY = "ezyo.place";
/** A phone indoors is often this far off. */
const SAME_PLACE_KM = 0.1;
const KM_PER_DEGREE = 111.2;

export function usePicked(): Picked | null {
  const saved = useSyncExternalStore(
    watchPhone,
    () => readPhone(STORAGE_KEY),
    () => null,
  );
  return useMemo(() => parsePicked(saved), [saved]);
}

/** Without a street, that comes a moment later, if the map knows it. Nobody waits for it. */
export async function pickPlace(picked: Picked) {
  const saved = JSON.stringify(picked);
  writePhone(STORAGE_KEY, saved);
  if (picked.area) return;
  const area = await addressAt(picked).catch(() => null);
  // Someone can pick another place in the meantime.
  if (area && readPhone(STORAGE_KEY) === saved) {
    writePhone(STORAGE_KEY, JSON.stringify({ ...picked, area }));
  }
}

/** For when a saved address takes over. */
export function forgetPlace() {
  writePhone(STORAGE_KEY, null);
}

/** What was saved can be from another version of the app, or be damaged. */
export function parsePicked(saved: string | null): Picked | null {
  try {
    const { lat, lng, area } = Object(JSON.parse(saved ?? "null")) as Picked;
    const isPlace =
      Number.isFinite(lat) && Number.isFinite(lng) && typeof area === "string";
    return isPlace ? { lat, lng, area } : null;
  } catch {
    return null;
  }
}

/** The first part of its address is its name. */
export function toPlace({ lat, lng, area }: Picked): DeliveryPlace {
  const [name, ...rest] = area.split(", ");
  return {
    id: null,
    label: name || "your location",
    address: rest.join(", "),
    lat,
    lng,
  };
}

export const toPin = ({ lat, lng }: Picked): Pin => ({ lat, lng, zoom: 18 });

type Saved = { all: Address[]; chosen: Address | null };

/** The saved address in use: the chosen one, or the nearest one at the place that was picked since. */
export function addressInUse(
  { all, chosen }: Saved,
  picked: Picked | null,
): Address | null {
  if (!picked) return chosen;
  const near = (chosen ? [chosen, ...all] : all)
    .map((address) => ({ address, km: kmBetween(address, picked) }))
    .filter(({ km }) => km <= SAME_PLACE_KM)
    // The chosen one comes first, so it stays when another one is just as near.
    .sort((a, b) => a.km - b.km);
  return near[0]?.address ?? null;
}

export function whereTo(
  saved: Saved,
  picked: Picked | null,
): DeliveryPlace | null {
  return addressInUse(saved, picked) ?? (picked && toPlace(picked));
}

function kmBetween(address: Address, picked: Picked) {
  const north = address.lat - picked.lat;
  const east =
    (address.lng - picked.lng) * Math.cos((picked.lat * Math.PI) / 180);
  return Math.hypot(north, east) * KM_PER_DEGREE;
}

export const placeKey = ({ id, lat, lng }: DeliveryPlace) =>
  id ?? `${lat},${lng}`;

/** The page to choose another one. */
export const changePlace = ({ id }: DeliveryPlace) =>
  id ? "/address" : "/location";
