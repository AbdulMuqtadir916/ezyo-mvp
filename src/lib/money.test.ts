import { expect, it } from "vitest";
import { formatPaise, toPaise } from "./money";

it.each([
  ["299", 29900],
  ["299.5", 29950],
  ["299.05", 29905],
  ["0.50", 50],
  ["1,299.50", 129950],
  ["₹ 40", 4000],
  ["1.15", 115],
  ["9999999.99", 999999999],
])("reads %s as %i paise", (text, paise) => {
  expect(toPaise(text)).toBe(paise);
});

it.each([
  "",
  "0",
  "0.00",
  "-5",
  "abc",
  "299.999",
  "12.",
  ".5",
  "1e3",
  "10000000",
])("does not take %j as a price", (text) => {
  expect(toPaise(text)).toBeNull();
});

it("shows paise as rupees", () => {
  expect([4000, 129950, 10000000].map(formatPaise)).toEqual([
    "₹40",
    "₹1,299.50",
    "₹1,00,000",
  ]);
});
