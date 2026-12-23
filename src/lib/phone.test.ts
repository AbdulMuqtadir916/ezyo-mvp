import { expect, it } from "vitest";
import { toInternationalPhone } from "./phone";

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

it.each(["", "12345", "1234567890", "98765432101", "+91 12345", "+91 98765 432101", "+0123456789", "98765abcde"])(
  "refuses %j",
  (input) => {
    expect(toInternationalPhone(input)).toBeNull();
  },
);
