import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

type Handler = (event: object) => void;
const handlers: Record<string, Handler> = {};
const showNotification = vi.fn();
const matchAll = vi.fn();
const openWindow = vi.fn();
const self = {
  addEventListener: (name: string, handler: Handler) => {
    handlers[name] = handler;
  },
  location: { origin: "https://app.example" },
  navigator: { userAgent: "" },
  registration: { showNotification },
  clients: { matchAll, openWindow },
};
new Function("self", readFileSync("public/sw.js", "utf8"))(self);

/** Hands over a message at once, so no test has to wait for it. */
class FakeChannel {
  port1: { onmessage?: Handler; close: () => void } = { close: () => {} };
  port2 = {
    postMessage: (data: string) => this.port1.onmessage?.({ data }),
  };
}
vi.stubGlobal("MessageChannel", FakeChannel);

/** Runs a handler and waits for what it started, as the browser does. */
async function fire(name: string, event: object) {
  const work: unknown[] = [];
  handlers[name]({ ...event, waitUntil: (one: unknown) => work.push(one) });
  await Promise.all(work);
}
const tap = (url?: string) =>
  fire("notificationclick", {
    notification: { close: () => {}, data: url && { url } },
  });

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers();
  self.navigator.userAgent = "Mozilla/5.0 (Android) Chrome/140 Mobile Safari";
});
afterEach(() => vi.useRealTimers());

test("shows what the server sent, one for each order", async () => {
  const data = {
    title: "New order",
    body: "₹230",
    url: "/shop?order=1",
    tag: "a",
  };
  await fire("push", { data: { json: () => ({ data }) } });
  expect(showNotification).toHaveBeenCalledWith(
    "New order",
    expect.objectContaining({
      body: "₹230",
      tag: "a",
      renotify: true,
      data: { url: "/shop?order=1" },
    }),
  );
});

test("always shows something", async () => {
  await fire("push", { data: null });
  expect(showNotification).toHaveBeenCalledWith("Ezyo", expect.anything());
});

/** A window of Ezyo. The page in it says that it has a pop-up, or says nothing. */
const windowThat = (visibilityState: string, hasPopUp: boolean) => ({
  visibilityState,
  postMessage: vi.fn((_message: unknown, ports?: FakeChannel["port2"][]) => {
    if (hasPopUp) ports?.[0].postMessage("shown");
  }),
});
async function pushNewOrder(
  windows: object[],
  more: { popUp?: string } = { popUp: "yes" },
) {
  matchAll.mockResolvedValue(windows);
  const data = { title: "New order", ...more };
  const done = fire("push", { data: { json: () => ({ data }) } });
  await vi.advanceTimersByTimeAsync(1_000);
  await done;
}

test("stays quiet while the page the person looks at has a pop-up", async () => {
  await pushNewOrder([windowThat("hidden", true), windowThat("visible", true)]);
  expect(showNotification).not.toHaveBeenCalled();
});

test.each([
  ["Ezyo is closed", []],
  ["Ezyo is in the background", [windowThat("hidden", true)]],
  ["the page does not answer", [windowThat("visible", false)]],
])("shows a new order when %s", async (_, windows) => {
  await pushNewOrder(windows);
  expect(showNotification).toHaveBeenCalledTimes(1);
});

test("shows everything else, and on an iPhone also a new order", async () => {
  const windows = [windowThat("visible", true)];
  await pushNewOrder(windows, {});
  expect(showNotification).toHaveBeenCalledTimes(1);

  self.navigator.userAgent = "Mozilla/5.0 (iPhone) CriOS/140 Mobile Safari";
  await pushNewOrder(windows);
  expect(showNotification).toHaveBeenCalledTimes(2);
});

test("a customer hears about a change once, from the page or from the notification", async () => {
  const change = { popUp: "e1" };
  const open = windowThat("visible", true);
  const behind = windowThat("hidden", true);
  await pushNewOrder([behind, open], change);
  expect(open.postMessage.mock.calls.map(([message]) => message)).toEqual([
    { ask: "e1" },
  ]);
  expect(showNotification).not.toHaveBeenCalled();
  expect(behind.postMessage.mock.calls).toEqual([[{ told: "e1" }]]);

  await pushNewOrder([behind], change);
  expect(showNotification).toHaveBeenCalledTimes(1);
  expect(behind.postMessage).toHaveBeenLastCalledWith({ told: "e1" });
});

test("a page that answers too late does not say it after the notification", async () => {
  const late = windowThat("visible", false);
  await pushNewOrder([late], { popUp: "e1" });
  expect(showNotification).toHaveBeenCalledTimes(1);
  expect(late.postMessage).toHaveBeenLastCalledWith({ told: "e1" });
});

test("an iPhone shows the notification, and leaves the open page its pop-up", async () => {
  self.navigator.userAgent = "Mozilla/5.0 (iPhone) CriOS/140 Mobile Safari";
  const open = windowThat("visible", true);
  await pushNewOrder([open], { popUp: "e1" });
  expect(showNotification).toHaveBeenCalledTimes(1);
  expect(open.postMessage).not.toHaveBeenCalled();
});

test("a tap opens the order in the window that is there", async () => {
  const window = { focus: vi.fn(), navigate: vi.fn() };
  matchAll.mockResolvedValue([window]);
  await tap("/shop?order=1");
  expect(window.navigate).toHaveBeenCalledWith(
    "https://app.example/shop?order=1",
  );
  expect(openWindow).not.toHaveBeenCalled();
});

test("or in a new one, and never on another site", async () => {
  matchAll.mockResolvedValue([]);
  await tap("/orders/1");
  expect(openWindow).toHaveBeenLastCalledWith("https://app.example/orders/1");
  await tap("https://evil.example/");
  expect(openWindow).toHaveBeenLastCalledWith("/");
});
