import { expect, it, vi } from "vitest";

vi.mock("@/components/auth-provider", () => ({ useAuth: vi.fn() }));
vi.mock("@/components/new-orders", () => ({ useNewOrders: vi.fn() }));
vi.mock("./shop-gate", () => ({ useMyShop: vi.fn() }));

import type { ShopPermission } from "@/lib/shop/my-shop";
import { shopTabs } from "./shop-nav";

const tabsFor = (isOwner: boolean, ...may: ShopPermission[]) =>
  shopTabs({ isOwner, can: (one) => isOwner || may.includes(one) }, 3);

it.each([
  ["the owner", tabsFor(true), ["Products", "Manage"]],
  ["someone who changes the stock", tabsFor(false, "stock.edit"), ["Products"]],
  ["someone who only answers orders", tabsFor(false, "orders.view"), []],
])("shows %s the pages that they can open", (_, tabs, own) => {
  expect(tabs.map(({ label }) => label)).toEqual([
    "Shop orders",
    ...own,
    "Shopping",
    "Profile",
  ]);
  expect(tabs[0].waiting).toBe(3);
});
