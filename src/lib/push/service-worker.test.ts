import { readFileSync } from "node:fs";
import { beforeEach, expect, test, vi } from "vitest";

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
  registration: { showNotification },
  clients: { matchAll, openWindow },
};
new Function("self", readFileSync("public/sw.js", "utf8"))(self);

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

beforeEach(() => vi.resetAllMocks());

test("shows what the server sent, one alert for each order", async () => {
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
