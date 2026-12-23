import { beforeEach, expect, it, vi } from "vitest";

const answer = vi.fn();
const sentKeys: string[] = [];
vi.mock("@/lib/supabase/client", () => ({
  getSupabase: () => ({
    rpc: (_name: string, input: { idempotency_key: string }) => {
      sentKeys.push(input.idempotency_key);
      return { throwOnError: answer };
    },
  }),
}));

import { placeOrder } from "./place-order";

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
  total: 16000,
};
const lost = Object.assign(new Error("Failed to fetch"), { code: "" });
const refused = Object.assign(new Error("Closed"), { code: "PT422" });

beforeEach(async () => {
  // Ends an attempt that an earlier test left open.
  answer.mockResolvedValueOnce({ data: { id: "x", is_new: true } });
  await placeOrder(order);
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

it("starts over after an order, and after the shop's rules refused one", async () => {
  answer.mockRejectedValueOnce(refused);
  await expect(placeOrder(order)).rejects.toThrow();
  answer.mockResolvedValueOnce({ data: { id: "1", is_new: true } });
  await placeOrder(order);
  answer.mockResolvedValueOnce({ data: { id: "2", is_new: true } });
  await placeOrder(order);
  expect(new Set(sentKeys).size).toBe(3);
});
