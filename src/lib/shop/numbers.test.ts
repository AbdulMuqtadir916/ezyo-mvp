import { describe, expect, it } from "vitest";
import { endedText, formatSeconds } from "./numbers";

describe("formatSeconds", () => {
  it.each([
    [0, "0 sec"],
    [59, "59 sec"],
    [60, "1 min"],
    [89, "1 min"],
    [170, "3 min"],
    [900, "15 min"],
  ])("%i is %s", (seconds, text) => {
    expect(formatSeconds(seconds)).toBe(text);
  });
});

describe("endedText", () => {
  it.each([
    ["Rejected: Out of stock", "rejected", null, "Out of stock"],
    [
      "Cancelled: No answer from the shop",
      "cancelled",
      "system",
      "No answer from the shop",
    ],
    [
      "Cancelled: Nobody could deliver",
      "cancelled",
      "staff",
      "Nobody could deliver",
    ],
    ["Cancelled by the customer", "cancelled", "customer", null],
  ] as const)("%s", (text, status, cancelled_by, reason) => {
    expect(endedText({ status, cancelled_by, reason, orders: 1 })).toBe(text);
  });
});
