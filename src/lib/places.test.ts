import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/google-maps", () => ({ loadGoogleMaps: vi.fn() }));

import { loadGoogleMaps } from "@/lib/google-maps";
import {
  addressAt,
  areaOf,
  findPlace,
  searchPlaces,
  toPlace,
  type Found,
} from "./places";

const suggest = vi.fn();
const geocode = vi.fn();
const here = { lat: 17.4, lng: 78.44 };

beforeEach(() => {
  vi.mocked(loadGoogleMaps).mockResolvedValue({
    importLibrary: async (name: string) =>
      name === "places"
        ? {
            AutocompleteSuggestion: { fetchAutocompleteSuggestions: suggest },
          }
        : {
            Geocoder: class {
              geocode = geocode;
            },
          },
  } as unknown as typeof google.maps);
});
afterEach(() => vi.resetAllMocks());

const part = (long_name: string, ...types: string[]) => ({ long_name, types });
const ROAD = part("Lake View Road", "route");
const COLONY = part("Green Colony", "sublocality_level_2", "sublocality");
const AREA = part("Palm Hills", "sublocality_level_1", "sublocality");
const CITY = part("Hyderabad", "locality", "political");
const REST = [
  part("Telangana", "administrative_area_level_1"),
  part("India", "country"),
  part("500099", "postal_code"),
];

/** A made-up answer, for a place this many metres high. */
const found = (
  address_components: Found["address_components"],
  metres = 300,
) => ({
  types: ["street_address"],
  address_components,
  geometry: {
    location: { toJSON: () => here },
    viewport: {
      toJSON: () => ({
        north: here.lat + metres / 111_200,
        south: here.lat,
        east: 0,
        west: 0,
      }),
    },
  },
});

describe("the address", () => {
  it("goes from small to large, with the pincode and without the state", () => {
    expect(areaOf([ROAD, COLONY, AREA, CITY, ...REST])).toBe(
      "Lake View Road, Green Colony, Palm Hills, Hyderabad 500099",
    );
  });

  it("does not say the same area twice", () => {
    const road = part("Road No 1, Palm Hills", "route");
    expect(areaOf([road, AREA, CITY])).toBe("Road No 1, Palm Hills, Hyderabad");
  });

  it("leaves out a road without a name", () => {
    expect(areaOf([part("Unnamed Road", "route"), AREA, CITY])).toBe(
      "Palm Hills, Hyderabad",
    );
  });
});

describe("a place that somebody chose", () => {
  it("starts with the name of the building, but not with its number", () => {
    const named = part("Blue Towers", "premise");
    const numbered = part("8-2-1/A", "premise");
    expect(toPlace(found([named, AREA, CITY])).address).toBe(
      "Blue Towers, Palm Hills, Hyderabad",
    );
    expect(toPlace(found([numbered, AREA, CITY])).address).toBe(
      "Palm Hills, Hyderabad",
    );
  });

  it("shows a building from close by and a colony from further away", () => {
    expect(toPlace(found([AREA], 300)).zoom).toBe(18);
    expect(toPlace(found([AREA], 500)).zoom).toBe(16);
    // Even a whole city is a place, so that nobody has to zoom after a search.
    expect(toPlace(found([CITY], 40_000)).zoom).toBe(16);
  });

  it("is looked up by its id", async () => {
    geocode.mockResolvedValue({ results: [found([AREA, CITY])] });
    expect(await findPlace("abc")).toEqual({
      ...here,
      zoom: 18,
      address: "Palm Hills, Hyderabad",
    });
    expect(geocode).toHaveBeenCalledWith(
      expect.objectContaining({ placeId: "abc" }),
    );
  });

  it("is an error when Google does not know it any more", async () => {
    geocode.mockResolvedValue({ results: [] });
    await expect(findPlace("abc")).rejects.toThrow();
  });
});

describe("the search", () => {
  it("only looks in India, and near the map first", async () => {
    suggest.mockResolvedValue({ suggestions: [] });
    expect(await searchPlaces("palm", here)).toEqual([]);
    expect(suggest).toHaveBeenCalledWith({
      input: "palm",
      includedRegionCodes: ["in"],
      locationBias: { center: here, radius: 20_000 },
    });
  });

  it("gives the name and where that is", async () => {
    suggest.mockResolvedValue({
      suggestions: [
        {
          placePrediction: {
            placeId: "a",
            text: { text: "Palm Hills, Hyderabad" },
            mainText: { text: "Palm Hills" },
            secondaryText: { text: "Hyderabad" },
          },
        },
        { placePrediction: null },
        {
          placePrediction: {
            placeId: "b",
            text: { text: "Palm Garden" },
            mainText: null,
            secondaryText: null,
          },
        },
      ],
    });
    expect(await searchPlaces("palm", here)).toEqual([
      { id: "a", title: "Palm Hills", area: "Hyderabad" },
      { id: "b", title: "Palm Garden", area: "" },
    ]);
  });

  it("does not wait for ever", async () => {
    vi.useFakeTimers();
    suggest.mockReturnValue(new Promise(() => {}));
    const result = expect(searchPlaces("palm", here)).rejects.toThrow(
      "too long",
    );
    await vi.runAllTimersAsync();
    await result;
    vi.useRealTimers();
  });
});

describe("what is at the pin", () => {
  it("skips an answer that is only a code", async () => {
    const code = { ...found([CITY]), types: ["plus_code"] };
    geocode.mockResolvedValue({ results: [code, found([ROAD, AREA])] });
    expect(await addressAt(here)).toBe("Lake View Road, Palm Hills");
  });

  it("is nothing where Google has no address", async () => {
    geocode.mockResolvedValue({ results: [] });
    expect(await addressAt(here)).toBeNull();
  });

  it("only sends the place, also when it is given more", async () => {
    geocode.mockResolvedValue({ results: [] });
    await addressAt({ ...here, label: "Home", id: "1" } as typeof here);
    expect(geocode.mock.calls[0][0].location).toEqual(here);
  });
});
