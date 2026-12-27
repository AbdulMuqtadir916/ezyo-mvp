import type { Pin } from "@/lib/customer/new-address";

/**
 * Finds addresses in the data of OpenStreetMap, with the free service Photon. It gets the
 * words typed or the place of the pin, and never who is asking.
 */
const PHOTON = "https://photon.komoot.io";
const WAIT_MS = 6_000;

export type Place = {
  id: string;
  /** What it is called, such as a building or a street. */
  title: string;
  /** Street, area, city and pincode in one line. */
  address: string;
  lat: number;
  lng: number;
};

export type Feature = {
  geometry: { coordinates: [lng: number, lat: number] };
  properties: Partial<
    Record<
      | "osm_type"
      | "name"
      | "housenumber"
      | "street"
      | "locality"
      | "district"
      | "city"
      | "postcode"
      | "countrycode",
      string
    >
  > & { osm_id?: number };
};

/** Places in India with these words, the ones close to `near` first. */
export async function searchPlaces(
  text: string,
  near: { lat: number; lng: number },
): Promise<Place[]> {
  const features = await ask("/api/", {
    q: text,
    lat: near.lat.toFixed(3),
    lon: near.lng.toFixed(3),
    limit: "8",
  });
  return features
    .filter(({ properties }) => properties.countrycode === "IN")
    .slice(0, 5)
    .map(toPlace);
}

/** The street and area where the pin is. Null where the map has no address. */
export async function addressAt({
  lat,
  lng,
}: Pick<Pin, "lat" | "lng">): Promise<string | null> {
  const [feature] = await ask("/reverse", {
    lat: lat.toFixed(5),
    lon: lng.toFixed(5),
  });
  return feature ? areaOf(feature) || null : null;
}

async function ask(path: string, params: Record<string, string>) {
  const query = new URLSearchParams({ ...params, lang: "en" });
  const response = await fetch(`${PHOTON}${path}?${query}`, {
    signal: AbortSignal.timeout(WAIT_MS),
    referrerPolicy: "no-referrer",
  });
  if (!response.ok)
    throw new Error(`Address search failed (${response.status})`);
  return ((await response.json()) as { features: Feature[] }).features;
}

export function toPlace(feature: Feature): Place {
  const { osm_type, osm_id, name, street, city } = feature.properties;
  const [lng, lat] = feature.geometry.coordinates;
  const area = areaOf(feature);
  const title = name ?? street ?? city ?? area;
  return {
    id: `${osm_type}${osm_id}`,
    title,
    address: withoutRepeats([name, area]),
    lat,
    lng,
  };
}

function areaOf({ properties }: Feature) {
  const { street, locality, district, city, postcode } = properties;
  const place = withoutRepeats([
    street,
    locality,
    // "Ward 93 Banjara Hills": nobody writes the ward in an address.
    district?.replace(/^Ward \d+\s*/, ""),
    city,
  ]);
  return [place, postcode].filter(Boolean).join(" ");
}

/** Leaves out a part that another part before it already says. */
function withoutRepeats(parts: (string | undefined)[]) {
  const kept: string[] = [];
  for (const part of parts) {
    if (part && !kept.some((one) => one.includes(part))) kept.push(part);
  }
  return kept.join(", ");
}
