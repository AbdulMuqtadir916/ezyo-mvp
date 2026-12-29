import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ profile: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ getAdminSupabase: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  getSupabaseAs: () => ({ rpc: () => ({ throwOnError: mocks.profile }) }),
}));

import { GET } from "./route";

const ask = (login = "Bearer token") =>
  GET(
    new Request("http://localhost/api/admin/riders", {
      headers: { authorization: login },
    }),
  );

beforeEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv("BORZO_API_KEY", "test-key");
  mocks.profile.mockResolvedValue({ data: { is_super_admin: true } });
});

it("tells the Super Admin which partners are set up, and no keys", async () => {
  const response = await ask();
  const text = await response.text();
  expect(text).not.toContain("test-key");
  expect(JSON.parse(text).partners).toContainEqual({
    id: "borzo",
    name: "Borzo",
    paid_by: "shop",
    is_set_up: true,
    is_practice: true,
  });

  vi.stubEnv("BORZO_API_KEY", "");
  expect((await (await ask()).json()).partners[0].is_set_up).toBe(false);
});

it("tells nobody else", async () => {
  expect((await ask("")).status).toBe(401);
  mocks.profile.mockResolvedValue({ data: { is_super_admin: false } });
  expect((await ask()).status).toBe(403);
  mocks.profile.mockResolvedValue({ data: null });
  expect((await ask()).status).toBe(403);
  mocks.profile.mockRejectedValue(
    Object.assign(new Error("JWT expired"), { code: "PGRST303" }),
  );
  expect((await ask()).status).toBe(401);
});
