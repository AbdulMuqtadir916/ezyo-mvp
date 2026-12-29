import { beforeEach, expect, it, vi } from "vitest";

const answer = vi.fn();
const found = vi.fn();
const sentKeys: string[] = [];
vi.mock("@/lib/supabase/client", () => ({
  getSupabase: () => ({
    rpc: (_name: string, input: { idempotency_key: string }) => {
      sentKeys.push(input.idempotency_key);
      return { throwOnError: answer };
    },
    from: () => {
      const query = {
        select: () => query,
        eq: () => query,
        maybeSingle: () => query,
        throwOnError: found,
      };
      return query;
    },
  }),
}));

import { readPhone, writePhone } from "@/lib/phone-storage";
import {
  findLostOrder,
  forgetAttempt,
  isSameCart,
  placeOrder,
} from "./place-order";

const eggs = {
  productId: "eggs",
  sizeId: null,
  mode: "none" as const,
  amount: 2,
};
const order = {
  shopId: "shop",
  addressId: "home",
  lines: [eggs],
  method: "cash" as const,
  fulfilment: "delivery" as const,
  total: 16000,
};
const lost = Object.assign(new Error("Failed to fetch"), { code: "" });
const refused = Object.assign(new Error("Closed"), { code: "PT422" });

beforeEach(() => {
  forgetAttempt("shop");
  sentKeys.length = 0;
});

it("tries again with the same key when the answer got lost", async () => {
  answer.mockRejectedValueOnce(lost);
  await expect(placeOrder(order)).rejects.toThrow();
  answer.mockResolvedValueOnce({ data: { id: "1", is_new: false } });
  expect(await placeOrder(order)).toEqual({ id: "1", changesLost: false });
  expect(sentKeys[1]).toBe(sentKeys[0]);
});

it("says so when the cart was changed after a try that did arrive", async () => {
  answer.mockRejectedValueOnce(lost);
  await expect(placeOrder(order)).rejects.toThrow();
  answer.mockResolvedValueOnce({ data: { id: "1", is_new: false } });
  const more = { ...order, lines: [{ ...eggs, amount: 3 }] };
  expect(await placeOrder(more)).toEqual({ id: "1", changesLost: true });
});

it("says so when it was a delivery before", async () => {
  answer.mockRejectedValueOnce(lost);
  await expect(placeOrder(order)).rejects.toThrow();
  answer.mockResolvedValueOnce({ data: { id: "1", is_new: false } });
  const pickup = { ...order, fulfilment: "pickup" as const };
  expect(await placeOrder(pickup)).toEqual({ id: "1", changesLost: true });
});

it("starts over after an order, and after the shop's rules refused one", async () => {
  answer.mockRejectedValueOnce(refused);
  await expect(placeOrder(order)).rejects.toThrow();
  answer.mockResolvedValueOnce({ data: { id: "1", is_new: true } });
  await placeOrder(order);
  answer.mockResolvedValueOnce({ data: { id: "2", is_new: true } });
  await placeOrder(order);
  expect(new Set(sentKeys).size).toBe(3);
});

it("finds an order whose answer got lost until the customer has seen it", async () => {
  answer.mockRejectedValueOnce(lost);
  await expect(placeOrder(order)).rejects.toThrow();
  found.mockResolvedValue({ data: { id: "1" } });
  await findLostOrder("shop");
  const again = await findLostOrder("shop");
  expect(again?.id).toBe("1");
  expect(isSameCart(again!.sent, "home", [eggs])).toBe(true);
  expect(isSameCart(again!.sent, "work", [eggs])).toBe(false);
  expect(isSameCart(again!.sent, "home", [])).toBe(false);
  forgetAttempt("shop");
  expect(await findLostOrder("shop")).toBeNull();
});

it("starts over when the saved attempt is damaged", async () => {
  for (const damaged of ["{", "1", '{"key":"x"}']) {
    writePhone("ezyo.order-attempt.shop", damaged);
    answer.mockResolvedValueOnce({ data: { id: "1", is_new: true } });
    expect(await placeOrder(order)).toEqual({ id: "1", changesLost: false });
    expect(readPhone("ezyo.order-attempt.shop")).toBeNull();
  }
});
