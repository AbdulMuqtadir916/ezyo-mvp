import { expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/client", () => ({ getSupabase: vi.fn() }));

import { formatDay, formatTime, orderNumber } from "./orders";

it("shows times in India, wherever the phone thinks it is", () => {
  expect(formatTime("2026-12-24T14:05:00Z")).toBe("7:35 pm");
  expect(formatDay("2026-12-24T19:00:00Z")).toContain("25 Dec");
});

it("makes a short order number", () => {
  expect(orderNumber("3f0c1a52-7b1e-4c1e-9d59-0a1b2c3d4e5f")).toBe("#3F0C1A");
});
