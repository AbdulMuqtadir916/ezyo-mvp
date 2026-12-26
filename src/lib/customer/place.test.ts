import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/client", () => ({ getSupabase: vi.fn() }));
vi.mock("@/lib/places", () => ({ addressAt: vi.fn() }));

import { addressAt } from "@/lib/places";
import type { Address } from "./addresses";
import {
  addressInUse,
  changePlace,
  forgetPlace,
  parsePicked,
  pickPlace,
  toPlace,
  whereTo,
} from "./place";

const KEY = "ezyo.place";
const store = new Map<string, string>();
const saved = () => parsePicked(store.get(KEY) ?? null);
const lookUp = vi.mocked(addressAt);

const home = { id: "a", label: "Home", lat: 17.4, lng: 78.4 } as Address;
const work = { id: "b", label: "Work", lat: 17.45, lng: 78.4 } as Address;
const both = { all: [home, work], chosen: home };
/** `metres` north of Work. */
const nearWork = (metres: number) => ({
  lat: work.lat + metres / 111_200,
  lng: work.lng,
  area: "Road No 12, Banjara Hills, Hyderabad 500034",
});

beforeEach(() => {
  store.clear();
  lookUp.mockReset();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, text: string) => store.set(key, text),
    removeItem: (key: string) => store.delete(key),
  });
});

describe("where to deliver", () => {
  it("is the saved address, until someone picks a place", () => {
    expect(whereTo(both, null)).toBe(home);
    expect(whereTo({ all: [], chosen: null }, null)).toBeNull();
  });

  it("is the picked place, with the street as its name", () => {
    expect(whereTo(both, nearWork(400))).toEqual({
      id: null,
      label: "Road No 12",
      address: "Banjara Hills, Hyderabad 500034",
      lat: nearWork(400).lat,
      lng: work.lng,
    });
    expect(addressInUse(both, nearWork(400))).toBeNull();
  });

  it("is the saved address at the picked place, so nobody types it again", () => {
    expect(whereTo(both, nearWork(80))).toBe(work);
  });

  it("is the nearest of two saved addresses close to each other", () => {
    const { lat, lng } = nearWork(-78);
    const aunt = { id: "c", label: "Aunt", lat, lng } as Address;
    const all = [aunt, work];
    for (const chosen of all) {
      expect(whereTo({ all, chosen }, nearWork(0))).toBe(work);
      expect(whereTo({ all, chosen }, nearWork(-30))).toBe(work);
      expect(whereTo({ all, chosen }, nearWork(-50))).toBe(aunt);
      expect(whereTo({ all, chosen }, nearWork(-78))).toBe(aunt);
    }
  });

  it("is the chosen one of two addresses in the same building", () => {
    const office = { ...work, id: "c", label: "Office" };
    const all = [home, work, office];
    expect(whereTo({ all, chosen: office }, nearWork(20))).toBe(office);
    expect(whereTo({ all, chosen: home }, nearWork(20))).toBe(work);
  });

  it("has a name where the map knows no street", () => {
    const { label, address } = toPlace({ lat: 17.4, lng: 78.4, area: "" });
    expect({ label, address }).toEqual({ label: "your location", address: "" });
  });

  it("is changed on the page it came from", () => {
    expect(changePlace(home)).toBe("/address");
    expect(changePlace(toPlace(nearWork(0)))).toBe("/location");
  });
});

describe("the picked place on this phone", () => {
  const here = { lat: 17.4, lng: 78.4, area: "" };

  it("is there at once, and its street a moment later", async () => {
    let answer: (street: string) => void = () => {};
    lookUp.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const picking = pickPlace(here);
    expect(saved()).toEqual(here);
    answer("Road No 12, Hyderabad");
    await picking;
    expect(saved()).toEqual({ ...here, area: "Road No 12, Hyderabad" });
  });

  it("is not looked up when the street is known", async () => {
    await pickPlace(nearWork(0));
    expect(lookUp).not.toHaveBeenCalled();
    expect(saved()).toEqual(nearWork(0));
  });

  it("stays without a street when the search does not work", async () => {
    lookUp.mockRejectedValue(new Error("Address search failed (429)"));
    await pickPlace(here);
    expect(saved()).toEqual(here);
  });

  it("does not come back with a street that arrives too late", async () => {
    lookUp.mockResolvedValue("Road No 12, Hyderabad");
    const first = pickPlace(here);
    void pickPlace(nearWork(0));
    await first;
    expect(saved()).toEqual(nearWork(0));

    const second = pickPlace(here);
    forgetPlace();
    await second;
    expect(saved()).toBeNull();
  });

  it.each([null, "", "null", "{", "[]", '{"lat":1,"lng":2}', '{"lat":"1"}'])(
    "is ignored when it is damaged: %s",
    (text) => expect(parsePicked(text)).toBeNull(),
  );
});
