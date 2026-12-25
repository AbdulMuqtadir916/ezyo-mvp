import { expect, it } from "vitest";
import { joinPhone, splitPhone, toInternationalPhone } from "./phone";

it.each([
  ["9876543210", "+919876543210"],
  ["98765 43210", "+919876543210"],
  ["098765-43210", "+919876543210"],
  ["919876543210", "+919876543210"],
  ["+91 98765 43210", "+919876543210"],
  ["+91 1234 567 890", "+911234567890"],
  ["+1 650 555 0100", "+16505550100"],
])("reads %s as %s", (input, expected) => {
  expect(toInternationalPhone(input)).toBe(expected);
});

it.each([
  "",
  "12345",
  "1234567890",
  "98765432101",
  "+91 12345",
  "+91 98765 432101",
  "+0123456789",
  "98765abcde",
])("refuses %j", (input) => {
  expect(toInternationalPhone(input)).toBeNull();
});

it.each([
  ["+91", "98765 43210", "+919876543210"],
  ["+91", "09876543210", "+919876543210"],
  ["+91", "919876543210", "+919876543210"],
  ["+91", "+91 98765 43210", "+919876543210"],
  ["+91", "+1 650 555 0100", "+16505550100"],
  ["+1", "650 555 0100", "+16505550100"],
  // A country that is not in the list keeps its code.
  ["+91", "+81 90 1234 5678", "+819012345678"],
  ["", "+8190123456789", "+8190123456789"],
  // Still typing: nothing is taken away.
  ["+91", "+", "+"],
  ["+91", "91987", "+9191987"],
])("the code %s with %s typed is %s", (code, typed, phone) => {
  expect(joinPhone(code, typed)).toBe(phone);
});

it("splits a saved number for the field, and starts with India", () => {
  expect(splitPhone("+919876543210")).toEqual({
    code: "+91",
    number: "9876543210",
  });
  expect(splitPhone("+971501234567")).toEqual({
    code: "+971",
    number: "501234567",
  });
  expect(splitPhone("+819012345678")).toEqual({
    code: "",
    number: "+819012345678",
  });
  expect(splitPhone("")).toEqual({ code: "+91", number: "" });
});
