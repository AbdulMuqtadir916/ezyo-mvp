import type { User } from "firebase/auth";
import { beforeEach, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn());
const shop = vi.hoisted(() => ({ getShopCode: vi.fn(), forgetShopCode: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({ getSupabase: () => ({ rpc }) }));
const loadMyShop = vi.hoisted(() => vi.fn());
vi.mock("@/lib/shop-code", () => shop);
vi.mock("@/lib/shop/my-shop", () => ({ loadMyShop }));

import { completeLogin } from "./complete-login";

const profile = { id: "p1", phone: "+16505550106", name: null, is_super_admin: false };
const fetchMock = vi.fn();
const getIdToken = vi.fn();

function user(role?: string) {
  return {
    getIdTokenResult: async () => ({ claims: role ? { role } : {} }),
    getIdToken,
  } as unknown as User;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", fetchMock);
  getIdToken.mockResolvedValue("token");
  fetchMock.mockResolvedValue({ ok: true });
  loadMyShop.mockResolvedValue(null);
  shop.getShopCode.mockReturnValue("fresh-basket");
  rpc.mockResolvedValue({ data: { ...profile, firebase_uid: "u1" }, error: null });
});

it("gets a new token after the claim and before asking the database", async () => {
  expect(await completeLogin(user())).toEqual({
    ...profile,
    has_shop: false,
    job: null,
  });
  expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer token");
  const refreshed = getIdToken.mock.calls.findIndex(([force]) => force === true);
  expect(refreshed).toBeGreaterThan(-1);
  expect(getIdToken.mock.invocationCallOrder[refreshed]).toBeLessThan(
    rpc.mock.invocationCallOrder[0],
  );
});

it("skips the server when the token has the claim", async () => {
  await completeLogin(user("authenticated"));
  expect(fetchMock).not.toHaveBeenCalled();
  expect(rpc).toHaveBeenCalledWith("ensure_profile", { shop_code: "fresh-basket" });
  expect(shop.forgetShopCode).toHaveBeenCalled();
});

it("keeps the shop code when the profile fails, so trying again still counts", async () => {
  rpc.mockResolvedValue({ data: null, error: { code: "PGRST202" } });
  await expect(completeLogin(user("authenticated"))).rejects.toThrow("PGRST202");
  expect(shop.forgetShopCode).not.toHaveBeenCalled();
});

it("stops when the server refuses", async () => {
  fetchMock.mockResolvedValue({ ok: false, status: 401 });
  await expect(completeLogin(user())).rejects.toThrow("401");
  expect(rpc).not.toHaveBeenCalled();
});

it("knows when the person owns a shop or works in one", async () => {
  loadMyShop.mockResolvedValue({ id: "s1", name: "Fresh Basket", role: "order_handler" });
  expect(await completeLogin(user("authenticated"))).toMatchObject({
    has_shop: true,
    job: "Order handler at Fresh Basket",
  });
  expect(loadMyShop).toHaveBeenCalledWith("p1");
});
