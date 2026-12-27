import { afterEach, beforeEach, expect, test, vi } from "vitest";

const send = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/firebase/admin", () => ({
  getAdminMessaging: () => ({ sendEachForMulticast: send }),
}));

import { sendAlert } from "./send";

const text = { title: "t", body: "b", url: "/", tag: "x" };
const ok = {};
const bad = (code: string) => ({ error: { code } });

beforeEach(() => {
  send.mockReset();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

async function run(tokens: string[], hasPopUp = false) {
  const result = sendAlert({ ...text, hasPopUp, tokens });
  await vi.runAllTimersAsync();
  return result;
}
const phonesCalled = () => send.mock.calls.map(([message]) => message.tokens);

test("sends only data, which public/sw.js shows", async () => {
  send.mockResolvedValue({ responses: [ok] });
  expect(await run(["a"])).toEqual({ gone: [], failed: [] });
  expect(send).toHaveBeenCalledTimes(1);
  expect(send.mock.calls[0][0].data).toEqual(text);
  expect(send.mock.calls[0][0].notification).toBeUndefined();

  await run(["a"], true);
  expect(send.mock.lastCall?.[0].data).toEqual({ ...text, popUp: "yes" });
});

test("tries again only for the phones that failed", async () => {
  send
    .mockResolvedValueOnce({
      responses: [ok, bad("messaging/server-unavailable"), ok],
    })
    .mockResolvedValueOnce({ responses: [ok] });
  expect(await run(["a", "b", "c"])).toEqual({ gone: [], failed: [] });
  expect(phonesCalled()).toEqual([["a", "b", "c"], ["b"]]);
});

test("reports phones that are gone, and does not try them again", async () => {
  send.mockResolvedValue({
    responses: [bad("messaging/registration-token-not-registered")],
  });
  expect(await run(["a"])).toEqual({ gone: ["a"], failed: [] });
  expect(send).toHaveBeenCalledTimes(1);
});

test("gives up after two more tries", async () => {
  const error = new Error("no connection");
  send.mockRejectedValue(error);
  expect(await run(["a"])).toEqual({
    gone: [],
    failed: [{ token: "a", error }],
  });
  expect(send).toHaveBeenCalledTimes(3);
});
