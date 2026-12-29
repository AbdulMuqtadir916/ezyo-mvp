import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  deleted: vi.fn(),
  sendAlert: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/push/send", () => ({ sendAlert: mocks.sendAlert }));
vi.mock("@/lib/supabase/admin", () => ({
  getAdminSupabase: () => ({
    rpc: (...args: unknown[]) => ({ throwOnError: () => mocks.rpc(...args) }),
    from: () => ({
      delete: () => ({
        in: (...args: unknown[]) => ({
          throwOnError: () => mocks.deleted(...args),
        }),
      }),
    }),
  }),
}));

import { POST } from "./route";

const id = "11111111-1111-4111-8111-111111111111";
function call(secret: string | null, body: unknown = { event_id: id }) {
  return POST(
    new Request("http://localhost/api/hooks/order-event", {
      method: "POST",
      headers: secret === null ? {} : { authorization: `Bearer ${secret}` },
      body: JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("DATABASE_WEBHOOK_SECRET", "test-secret");
  mocks.sendAlert.mockResolvedValue({ gone: [], failed: [] });
  mocks.rpc.mockResolvedValue({
    data: {
      order_id: "o1",
      from_status: null,
      to_status: "new",
      cancelled_by: null,
      reason: null,
      grand_total: 23000,
      shop_name: "Fresh Basket",
      customer_tokens: ["customer"],
      shop_tokens: ["owner"],
    },
  });
});
afterEach(() => vi.unstubAllEnvs());

it.each([null, "", "wrong"])(
  "refuses a call with secret %j",
  async (secret) => {
    expect((await call(secret)).status).toBe(401);
    expect(mocks.rpc).not.toHaveBeenCalled();
  },
);

it("refuses every call while there is no secret", async () => {
  vi.stubEnv("DATABASE_WEBHOOK_SECRET", "");
  expect((await call("")).status).toBe(401);
  expect((await call("undefined")).status).toBe(401);
});

it.each([null, {}, { event_id: "x" }])("needs the event: %j", async (body) => {
  expect((await call("test-secret", body)).status).toBe(400);
});

it("sends a new order to the phones of the shop only", async () => {
  expect((await call("test-secret")).status).toBe(204);
  expect(mocks.sendAlert).toHaveBeenCalledTimes(1);
  expect(mocks.sendAlert.mock.calls[0][0].tokens).toEqual(["owner"]);
  expect(mocks.deleted).not.toHaveBeenCalled();
});

it("sends nothing when the event was pushed already", async () => {
  mocks.rpc.mockResolvedValue({ data: null });
  expect((await call("test-secret")).status).toBe(204);
  expect(mocks.sendAlert).not.toHaveBeenCalled();
});

it("removes phones that are gone", async () => {
  mocks.sendAlert.mockResolvedValue({ gone: ["owner"], failed: [] });
  await call("test-secret");
  expect(mocks.deleted).toHaveBeenCalledWith("fcm_token", ["owner"]);
});
