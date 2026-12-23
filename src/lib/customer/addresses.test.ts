import { expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/client", () => ({ getSupabase: vi.fn() }));

import { pickChosen, type Address } from "./addresses";

const home = { id: "a" } as Address;
const work = { id: "b" } as Address;

it("uses the address picked on this phone", () => {
  expect(pickChosen([home, work], "b")).toBe(work);
});

it("falls back to the first when the picked one belongs to someone else", () => {
  expect(pickChosen([home, work], "x")).toBe(home);
  expect(pickChosen([], "x")).toBeNull();
});
