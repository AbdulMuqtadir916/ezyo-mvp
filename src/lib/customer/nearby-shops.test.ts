import { expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/client", () => ({ getSupabase: vi.fn() }));

import { formatDistance } from "./nearby-shops";

it.each([
  [0, "10 m"],
  [0.348, "350 m"],
  [0.994, "990 m"],
  [0.996, "1.0 km"],
  [1.249, "1.2 km"],
])("writes %d km as %s", (km, text) => {
  expect(formatDistance(km)).toBe(text);
});
