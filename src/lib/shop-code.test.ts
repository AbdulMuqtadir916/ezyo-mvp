import { beforeEach, expect, it, vi } from "vitest";
import { forgetShopCode, getShopCode, rememberShopCode } from "./shop-code";

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
  });
});

it("keeps the code from the link until it is forgotten", () => {
  rememberShopCode("?shop=Fresh-Basket");
  rememberShopCode("");
  expect(getShopCode()).toBe("fresh-basket");
  forgetShopCode();
  expect(getShopCode()).toBeNull();
});

it.each(["?shop=", "?shop=ab", "?shop=a--b", "?shop=<script>", "?other=fresh-basket"])(
  "ignores %s",
  (search) => {
    rememberShopCode(search);
    expect(getShopCode()).toBeNull();
  },
);

it("does not fail when storage is blocked", () => {
  vi.stubGlobal("localStorage", undefined);
  expect(() => rememberShopCode("?shop=fresh-basket")).not.toThrow();
  expect(getShopCode()).toBeNull();
});
