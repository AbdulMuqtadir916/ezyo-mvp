import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/client", () => ({ getSupabase: vi.fn() }));

import { getSupabase } from "@/lib/supabase/client";
import type { CartLine } from "./cart";
import {
  loadQuote,
  whyBlocked,
  withoutRemoved,
  type Quote,
  type QuoteLine,
} from "./quote";

const quote: Quote = {
  shop_name: "Fresh Basket",
  lines: [],
  items_total: 7050,
  delivery_fee: 2000,
  grand_total: 9050,
  min_order_value: 10000,
  free_delivery_above: null,
  accepted_payment_methods: ["cash"],
  upi_id: null,
  upi_qr_url: null,
  shop_address: "9 Shop Street",
  shop_lat: 17.4,
  shop_lng: 78.4,
  blocked_by: "minimum",
};

it("says how much is missing, not counting the delivery fee", () => {
  expect(whyBlocked(quote, "Home")).toBe(
    "The minimum order is ₹100. Add ₹29.50 more.",
  );
});

it("names the address the shop cannot deliver to", () => {
  expect(whyBlocked({ ...quote, blocked_by: "address" }, "Work")).toBe(
    "Fresh Basket can't deliver to Work right now.",
  );
  expect(
    whyBlocked({ ...quote, blocked_by: "address" }, "Work", "pickup"),
  ).toBe("Fresh Basket does not take orders from Work right now.");
});

it("says nothing when the cart can be ordered", () => {
  expect(whyBlocked({ ...quote, blocked_by: null }, "Home")).toBeNull();
});

describe("withoutRemoved", () => {
  const inCart = (productId: string, sizeId: string | null): CartLine => ({
    productId,
    sizeId,
    mode: sizeId ? "size" : "none",
    amount: 1,
  });
  const quoted = (
    product_id: string,
    size_id: string | null,
    problem: QuoteLine["problem"] = null,
  ) => ({ product_id, size_id, problem }) as QuoteLine;
  const mixed: Quote = {
    ...quote,
    blocked_by: "items",
    lines: [
      quoted("shirt", "S", "out_of_stock"),
      quoted("shirt", "M"),
      quoted("milk", null, "gone"),
    ],
  };

  it("asks to remove items as long as one of them can't be ordered", () => {
    const after = withoutRemoved(mixed, [
      inCart("shirt", "M"),
      inCart("milk", null),
    ]);
    expect(after.lines).toEqual([mixed.lines[1], mixed.lines[2]]);
    expect(after.blocked_by).toBe("items");
  });

  it("stops asking when the last of them is gone", () => {
    const after = withoutRemoved(mixed, [inCart("shirt", "M")]);
    expect(after.lines).toEqual([mixed.lines[1]]);
    expect(after.blocked_by).toBeNull();
  });

  it("keeps every other reason until the next answer", () => {
    const closed: Quote = { ...mixed, blocked_by: "closed" };
    expect(withoutRemoved(closed, [inCart("shirt", "M")]).blocked_by).toBe(
      "closed",
    );
  });
});

describe("loadQuote", () => {
  const place = { label: "Road No 12", address: "", lat: 17.4, lng: 78.4 };
  const rpc = vi.fn();
  function answer(result: { data?: unknown; error?: unknown }) {
    const reply = Promise.resolve({ data: null, error: null, ...result });
    rpc
      .mockReset()
      .mockReturnValue(Object.assign(reply, { throwOnError: () => reply }));
    vi.mocked(getSupabase).mockReturnValue({ rpc } as never);
  }

  it("asks with the saved address", async () => {
    answer({ data: quote });
    expect(await loadQuote("shop", { ...place, id: "home" }, [])).toBe(quote);
    expect(rpc).toHaveBeenCalledWith("quote_order", {
      shop_id: "shop",
      address_id: "home",
      cart: [],
      fulfilment: "delivery",
    });
  });

  it("asks with the place when there is no address, and can't be paid yet", async () => {
    answer({ data: { shop_name: "Fresh Basket", grand_total: 9050 } });
    expect(await loadQuote("shop", { ...place, id: null }, [])).toEqual({
      shop_name: "Fresh Basket",
      grand_total: 9050,
      accepted_payment_methods: [],
      upi_id: null,
      upi_qr_url: null,
      shop_address: null,
      shop_lat: null,
      shop_lng: null,
    });
    expect(rpc).toHaveBeenCalledWith("quote_cart", {
      shop_id: "shop",
      lat: 17.4,
      lng: 78.4,
      cart: [],
    });
  });

  it("has no answer for a shop that is not on Ezyo right now", async () => {
    answer({ error: { code: "PT404" } });
    expect(await loadQuote("shop", { ...place, id: null }, [])).toBeNull();
    const broken = { code: "57014" };
    answer({ error: broken });
    await expect(loadQuote("shop", { ...place, id: null }, [])).rejects.toBe(
      broken,
    );
  });
});
