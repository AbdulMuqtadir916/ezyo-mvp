import { CLOSE_ENOUGH, type Pin } from "@/lib/customer/new-address";
import { loadGoogleMaps } from "@/lib/google-maps";
import { zoomToFit } from "@/lib/map-scale";

/** Google has no time limit of its own. The first time, its script has to load too. */
const WAIT_MS = 10_000;
/** Places within this distance come first. */
const NEARBY_M = 20_000;
/** A single building in its surroundings. */
const CLOSEST = 18;
/** How high the map is. */
const MAP_PIXELS = 288;
/** Google shows a single building with about this much around it. */
const ONE_BUILDING_M = 350;

type Spot = Pick<Pin, "lat" | "lng">;

/** One line of the results. Google allows to show these words, but not to save them. */
export type Suggestion = {
  id: string;
  /** What it is called, such as a colony, a building or a shop. */
  title: string;
  /** Where that is. */
  area: string;
};

/** Where a suggestion is. Google allows to save this with the address of a customer. */
export type Place = Pin & {
  /** Street, area, city and pincode in one line. */
  address: string;
};

/** Places in India with these words, the ones close to `near` first. */
export async function searchPlaces(
  text: string,
  { lat, lng }: Spot,
): Promise<Suggestion[]> {
  const { suggestions } = await inTime(async () => {
    const { AutocompleteSuggestion } = await library("places");
    return AutocompleteSuggestion.fetchAutocompleteSuggestions({
      input: text,
      includedRegionCodes: ["in"],
      locationBias: { center: { lat, lng }, radius: NEARBY_M },
    });
  });
  return suggestions
    .map(({ placePrediction }) => placePrediction)
    .filter((one) => one !== null)
    .map(({ placeId, mainText, secondaryText, text: whole }) => ({
      id: placeId,
      title: mainText?.text ?? whole.text,
      area: secondaryText?.text ?? "",
    }));
}

/** Where the suggestion that somebody chose is. */
export async function findPlace(id: Suggestion["id"]): Promise<Place> {
  const { results } = await lookUp({ placeId: id });
  if (!results[0]) throw new Error("Google does not know this place any more");
  return toPlace(results[0]);
}

/** The street and area where the pin is. Null where Google has no address. */
export async function addressAt(spot: Spot): Promise<string | null> {
  const { results } = await lookUp({ location: spotOf(spot) });
  const best =
    // Where no street has a name, the first one is only a code.
    results.find(({ types }) => !types.includes("plus_code")) ?? results[0];
  return best ? areaOf(best.address_components) || null : null;
}

const lookUp = (request: google.maps.GeocoderRequest) =>
  inTime(async () => {
    const { Geocoder } = await library("geocoding");
    return new Geocoder().geocode({ ...request, fulfillOnZeroResults: true });
  });

type Libraries = {
  places: google.maps.PlacesLibrary;
  geocoding: google.maps.GeocodingLibrary;
};

async function library<Name extends keyof Libraries>(name: Name) {
  const maps = await loadGoogleMaps();
  return (await maps.importLibrary(name)) as Libraries[Name];
}

function inTime<T>(ask: () => Promise<T>): Promise<T> {
  return Promise.race([
    ask(),
    new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error("Google took too long")), WAIT_MS);
    }),
  ]);
}

const spotOf = ({ lat, lng }: Spot) => ({ lat, lng });

type Part = Pick<google.maps.GeocoderAddressComponent, "long_name" | "types">;

export type Found = {
  address_components: Part[];
  geometry: {
    location: { toJSON(): google.maps.LatLngLiteral };
    viewport: { toJSON(): google.maps.LatLngBoundsLiteral };
  };
};

export function toPlace({ address_components, geometry }: Found): Place {
  const { lat, lng } = geometry.location.toJSON();
  const { north, south } = geometry.viewport.toJSON();
  const metres = (north - south) * 111_200;
  return {
    lat,
    lng,
    // Of a colony or a street, as much as possible. Never so far away that it does not count as a place.
    zoom:
      metres <= ONE_BUILDING_M
        ? CLOSEST
        : Math.max(
            CLOSE_ENOUGH,
            Math.min(CLOSEST, zoomToFit(metres, MAP_PIXELS, lat)),
          ),
    address: withoutRepeats([
      nameOf(address_components),
      areaOf(address_components),
    ]),
  };
}

/** The name of a building. In Hyderabad it is often a number like "8-2-293/82/A", which is no name. */
const nameOf = (parts: Part[]) =>
  parts.find(
    ({ long_name, types }) =>
      ["premise", "establishment", "point_of_interest"].some((type) =>
        types.includes(type),
      ) && /\p{L}{3}/u.test(long_name),
  )?.long_name;

/** From small to large. Google also knows door numbers, but only the person knows which is theirs. */
const AREA = [
  "route",
  "sublocality_level_3",
  "sublocality_level_2",
  "neighborhood",
  "sublocality_level_1",
  "locality",
];

export function areaOf(parts: Part[]) {
  const named = (type: string) =>
    parts.find(({ types }) => types.includes(type))?.long_name;
  const area = AREA.map(named).filter((name) => name !== "Unnamed Road");
  return [withoutRepeats(area), named("postal_code")].filter(Boolean).join(" ");
}

/** Leaves out a part that another part before it already says. */
function withoutRepeats(parts: (string | undefined)[]) {
  const kept: string[] = [];
  for (const part of parts) {
    if (part && !kept.some((one) => one.includes(part))) kept.push(part);
  }
  return kept.join(", ");
}
