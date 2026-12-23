import { expect, it } from "vitest";
import { describeError } from "./describe-error";

it.each(["PT422", "PT404"])("shows our own message for %s", (code) => {
  expect(
    describeError({ code, message: "Empty this category first." }),
  ).toEqual({ message: "Empty this category first.", unexpected: false });
});

it("says it in our words when Postgres refuses", () => {
  const message = "permission denied for function add_product";
  expect(describeError({ code: "42501", message })).toEqual({
    message: "You do not have permission to do this.",
    unexpected: false,
  });
});

it.each([
  "Failed to fetch",
  "NetworkError when attempting to fetch resource.",
  "Load failed",
])("knows %j means there is no connection", (message) => {
  expect(describeError(new TypeError(message))).toEqual({
    message: "No internet connection. Check it and try again.",
    unexpected: false,
  });
});

it.each([
  { code: "23514", message: 'violates check constraint "x"' },
  new Error("x"),
  null,
  "x",
])("keeps technical errors away from the screen: %j", (error) => {
  expect(describeError(error)).toEqual({
    message: "Something went wrong. Try again.",
    unexpected: true,
  });
});
