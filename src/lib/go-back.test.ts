import { beforeEach, expect, test, vi } from "vitest";
import { goBack, goBackTo } from "./go-back";

const go = vi.fn();
const carts = new Map<string, string>();

/** The pages this tab has shown. The person is on the last one, unless `here` says another. */
function visit(pages: string[], here = pages.length - 1) {
  const entries = pages.map((page) => ({ url: `https://app.example${page}` }));
  vi.stubGlobal("window", {
    location: new URL(entries[here].url),
    history: { go },
    navigation: { currentEntry: { index: here }, entries: () => entries },
  });
}

beforeEach(() => {
  go.mockReset();
  carts.clear();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => carts.get(key) ?? null,
  });
});

test("goes back to the page the person came from", () => {
  visit(["/", "/orders", "/profile"]);
  expect(goBack()).toBe(true);
  expect(go).toHaveBeenCalledWith(-1);
});

test("goes back to the page above, over everything opened since", () => {
  visit(["/shop", "/shop/manage", "/shop/staff", "/shop/staff?add"]);
  expect(goBackTo("/shop/manage")).toBe(true);
  expect(go).toHaveBeenCalledWith(-2);
});

test("only takes the page above with the same question marks", () => {
  visit(["/shops/1?in=a", "/shops/1/cart"]);
  expect(goBackTo("/shops/1")).toBe(false);
  expect(go).not.toHaveBeenCalled();
});

test("leaves it to the link when the person was nowhere before", () => {
  visit(["/profile"]);
  expect(goBack()).toBe(false);
  expect(goBackTo("/")).toBe(false);
});

test("does not count the pages after this one", () => {
  visit(["/profile", "/orders"], 0);
  expect(goBack()).toBe(false);
});

test("leaves it to the link in a browser that can't tell", () => {
  vi.stubGlobal("window", {
    location: new URL("https://app.example/profile"),
    history: { go },
  });
  expect(goBack()).toBe(false);
  expect(goBackTo("/")).toBe(false);
});

test("skips the same page, which a saved form leaves behind", () => {
  visit(["/admin", "/admin/shops", "/admin/shops"]);
  goBack();
  expect(go).toHaveBeenCalledWith(-2);
});

test("skips a cart that is empty after the order, not one with something in it", () => {
  const pages = ["/shops/1", "/shops/1/cart", "/orders/9"];
  visit(pages);
  goBack();
  expect(go).toHaveBeenLastCalledWith(-2);

  const line = { productId: "p", sizeId: null, mode: "none", amount: 1 };
  carts.set("ezyo.cart.1", JSON.stringify([line]));
  goBack();
  expect(go).toHaveBeenLastCalledWith(-1);
});

test("leaves the address pages at once after choosing one", () => {
  visit(["/", "/profile", "/address", "/address/new"]);
  goBack("/address");
  expect(go).toHaveBeenCalledWith(-2);
});

test("leaves the page for a place too, on the way to a saved address", () => {
  visit(["/shops/1", "/location", "/address", "/address/new"]);
  goBack("/address", "/location");
  expect(go).toHaveBeenCalledWith(-3);
});
