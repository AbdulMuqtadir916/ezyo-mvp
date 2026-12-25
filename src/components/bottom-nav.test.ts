import { expect, it, vi } from "vitest";

vi.mock("@/components/auth-provider", () => ({ useAuth: vi.fn() }));
vi.mock("@/components/new-orders", () => ({ useNewOrders: vi.fn() }));

import { customerTabs, openTab } from "./bottom-nav";

const tabsFor = (isSignedIn: boolean | null, hasShop = false) =>
  customerTabs({ isSignedIn, hasShop, waiting: 2 });
const names = (...visitor: Parameters<typeof tabsFor>) =>
  tabsFor(...visitor).map(({ label }) => label);

it("shows everyone only the pages that they can open", () => {
  // Nobody sees "My orders" for a moment and then loses it.
  expect(names(null)).toEqual([]);
  expect(names(false)).toEqual(["Home"]);
  expect(names(true)).toEqual(["Home", "My orders", "Profile"]);
  expect(names(true, true)).toEqual([
    "Home",
    "My orders",
    "My shop",
    "Profile",
  ]);
});

it("has the number of new orders on My shop alone", () => {
  expect(tabsFor(true, true).map(({ waiting }) => waiting)).toEqual([
    undefined,
    undefined,
    2,
    undefined,
  ]);
});

it("knows which tab is open", () => {
  const tabs = tabsFor(true, true);
  expect(openTab("/", tabs)).toBe("/");
  expect(openTab("/orders/1", tabs)).toBe("/orders");
  expect(openTab("/shops/1", tabs)).toBeUndefined();
  expect(openTab("/address", tabs)).toBeUndefined();
});
