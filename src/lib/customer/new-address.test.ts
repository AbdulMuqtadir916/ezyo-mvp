import { expect, it } from "vitest";
import { checkAddress } from "./new-address";

const form = {
  label: " Home ",
  flat: " Test flat 1 ",
  area: " Test street ",
  landmark: " ",
};
const pin = { lat: 17.36, lng: 78.47, zoom: 17 };

it("trims what was typed and leaves an empty landmark out", () => {
  expect(checkAddress(form, pin).address).toEqual({
    label: "Home",
    address: "Test flat 1, Test street",
    landmark: null,
    lat: 17.36,
    lng: 78.47,
  });
});

it("needs a pin", () => {
  expect(checkAddress(form, null).errors?.pin).toMatch("Move the map");
});

it("refuses a pin set from far away, because it decides which shops deliver", () => {
  expect(checkAddress(form, { ...pin, zoom: 12 }).errors?.pin).toMatch(
    "Zoom in",
  );
});

it("names everything that is missing at once", () => {
  const { errors } = checkAddress(
    { label: "", flat: " ", area: "", landmark: "" },
    null,
  );
  expect(Object.keys(errors ?? {}).sort()).toEqual([
    "area",
    "flat",
    "label",
    "pin",
  ]);
});
