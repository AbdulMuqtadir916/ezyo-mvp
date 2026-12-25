import { expect, it } from "vitest";
import type { MyShop } from "@/lib/shop/my-shop";
import { landingPage } from "./landing-page";

const shop = { id: "s1" } as MyShop;

it.each([
  ["a customer", false, null, "/"],
  ["an owner or staff member", false, shop, "/shop"],
  ["a Super Admin", true, null, "/admin"],
  ["a Super Admin who also has a shop", true, shop, "/admin"],
])("sends %s to the right page", (_, is_super_admin, shop, page) => {
  expect(landingPage({ is_super_admin, shop })).toBe(page);
});
