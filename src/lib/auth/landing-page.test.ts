import { expect, it } from "vitest";
import { landingPage } from "./landing-page";

it.each([
  ["a customer", false, false, "/"],
  ["an owner or staff member", false, true, "/shop"],
  ["a Super Admin", true, false, "/admin"],
  ["a Super Admin who also has a shop", true, true, "/admin"],
])("sends %s to the right page", (_, is_super_admin, has_shop, page) => {
  expect(landingPage({ is_super_admin, has_shop })).toBe(page);
});
