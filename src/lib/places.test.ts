import { expect, it } from "vitest";
import { toPlace, type Feature } from "./places";

const feature = (properties: Feature["properties"]): Feature => ({
  geometry: { coordinates: [78.44, 17.4] },
  properties: { osm_type: "N", osm_id: 1, ...properties },
});

it("writes the address in one line, without the number of the ward", () => {
  expect(
    toPlace(
      feature({
        name: "City Hospital",
        street: "Road No 12",
        locality: "Bhola Nagar",
        district: "Ward 93 Banjara Hills",
        city: "Hyderabad",
        postcode: "500034",
      }),
    ),
  ).toEqual({
    id: "N1",
    title: "City Hospital",
    address:
      "City Hospital, Road No 12, Bhola Nagar, Banjara Hills, Hyderabad 500034",
    lat: 17.4,
    lng: 78.44,
  });
});

it("does not say the same area twice", () => {
  expect(
    toPlace(
      feature({
        street: "Road No 12, Banjara Hills",
        district: "Ward 93 Banjara Hills",
        city: "Hyderabad",
      }),
    ).address,
  ).toBe("Road No 12, Banjara Hills, Hyderabad");
});
