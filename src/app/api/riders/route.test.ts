import { beforeEach, expect, it, vi } from "vitest";
import { PartnerRefused, PartnerSilent } from "@/lib/riders/partner";

const mocks = vi.hoisted(() => ({
  offerRides: vi.fn(),
  bookRide: vi.fn(),
  captured: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@sentry/nextjs", () => ({ captureException: mocks.captured }));
vi.mock("@/lib/supabase/server", () => ({
  getSupabaseAs: (token: string) => `the person with ${token}`,
}));
vi.mock("@/lib/riders/rides", () => ({
  offerRides: mocks.offerRides,
  bookRide: mocks.bookRide,
  PriceRose: class PriceRose extends Error {},
}));

import { PriceRose } from "@/lib/riders/rides";
import { POST as price } from "./price/route";
import { POST as book } from "./route";

const asked = {
  order_id: "11111111-1111-4111-8111-111111111111",
  weight_kg: 5,
  partner: "borzo",
  fee: 8400,
  paid: 14000,
};
const request = (
  body: unknown = asked,
  login: string | null = "Bearer token",
) =>
  new Request("http://localhost/api/riders", {
    method: "POST",
    headers: login === null ? {} : { authorization: login },
    body: JSON.stringify(body),
  });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.offerRides.mockResolvedValue([{ partner: "borzo", fee: 8400 }]);
  mocks.bookRide.mockResolvedValue(undefined);
});

it("tells the prices to the person who asks", async () => {
  const { order_id, weight_kg } = asked;
  const response = await price(request({ order_id, weight_kg }));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({
    offers: [{ partner: "borzo", fee: 8400 }],
  });
  expect(mocks.offerRides).toHaveBeenCalledWith(
    "the person with token",
    asked.order_id,
    5,
  );
});

it("books for the amounts that the person has seen", async () => {
  expect((await book(request())).status).toBe(204);
  expect(mocks.bookRide).toHaveBeenCalledWith("the person with token", {
    orderId: asked.order_id,
    weightKg: 5,
    partner: "borzo",
    fee: 8400,
    paid: 14000,
  });
});

it("books nothing for amounts that nobody has seen", async () => {
  await book(request({ ...asked, fee: undefined, paid: undefined }));
  expect(mocks.bookRide.mock.calls[0][1]).toMatchObject({ fee: 0, paid: 0 });
});

it.each([null, "", "Bearer ", "Basic abc"])(
  "needs a login, not %j",
  async (login) => {
    expect((await book(request(asked, login))).status).toBe(401);
    expect((await price(request(asked, login))).status).toBe(401);
    expect(mocks.bookRide).not.toHaveBeenCalled();
  },
);

it.each([
  null,
  "text",
  { ...asked, order_id: undefined },
  { ...asked, order_id: "1 or true" },
  { ...asked, order_id: [asked.order_id] },
  { ...asked, weight_kg: 0 },
  { ...asked, weight_kg: 21 },
  { ...asked, weight_kg: 4.5 },
  { ...asked, weight_kg: "5" },
  { ...asked, fee: "8400" },
  { ...asked, fee: 84.5 },
  { ...asked, fee: -8400 },
  { ...asked, paid: -1 },
  { ...asked, paid: null },
  { ...asked, partner: undefined },
  { ...asked, partner: "someone" },
  { ...asked, partner: "toString" },
])("refuses a request that makes no sense: %j", async (body) => {
  expect((await book(request(body))).status).toBe(400);
  expect(mocks.bookRide).not.toHaveBeenCalled();
});

const fromDatabase = (code: string, message = "Words of the database.") =>
  Object.assign(new Error(message), { code });

it.each([
  [new PriceRose(), 409, /^The price has just gone up/, false],
  [new PartnerRefused("Not there.", []), 422, /^Not there\.$/, false],
  [new PartnerRefused("Not now.", ["key"], true), 503, /^Not now\.$/, true],
  [new PartnerSilent("x"), 503, /^The delivery service does not answer/, true],
  [fromDatabase("PT422"), 422, /^Words of the database\.$/, false],
  [fromDatabase("PT404"), 404, /^Words of the database\.$/, false],
  [fromDatabase("42501", "table x"), 403, /^You do not have permission/, false],
  [fromDatabase("PGRST301", "JWT x"), 401, /^Sign in again\.$/, false],
  [fromDatabase("PGRST303", "JWT x"), 401, /^Sign in again\.$/, false],
])("says why it did not work: %s", async (error, status, words, isReported) => {
  mocks.bookRide.mockRejectedValue(error);
  const response = await book(request());
  expect(response.status).toBe(status);
  expect((await response.json()).error).toMatch(words);
  expect(mocks.captured).toHaveBeenCalledTimes(isReported ? 1 : 0);
});

it("leaves what nobody expects to the error reports", async () => {
  mocks.offerRides.mockRejectedValue(fromDatabase("XX000"));
  await expect(price(request())).rejects.toThrow("Words of the database.");
});
