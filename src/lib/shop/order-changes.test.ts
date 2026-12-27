import { afterEach, beforeEach, expect, test, vi } from "vitest";

type Status = "SUBSCRIBED" | "CLOSED";
type FakeChannel = { say: (status: Status) => void; change: () => void };

const channels: FakeChannel[] = [];
const removeChannel = vi.fn();
const supabase = {
  realtime: { setAuth: async () => {} },
  channel: vi.fn(() => {
    const fake = {} as FakeChannel;
    channels.push(fake);
    const channel = {
      on: (_type: string, _filter: object, changed: () => void) => {
        fake.change = changed;
        return channel;
      },
      subscribe: (tell: (status: Status) => void) => {
        fake.say = tell;
        return channel;
      },
      fake,
    };
    return channel;
  }),
  // Leaving a channel tells it that it is closed, as Supabase does.
  removeChannel: removeChannel.mockImplementation(
    async ({ fake }: { fake: FakeChannel }) => fake.say("CLOSED"),
  ),
};
vi.mock("@/lib/supabase/client", () => ({ getSupabase: () => supabase }));

import { listenTo } from "./order-changes";

const settle = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  channels.length = 0;
});
afterEach(() => vi.useRealTimers());

test("opens one connection for everyone who listens to the same orders", async () => {
  const [list, popUp] = [vi.fn(), vi.fn()];
  const leaveList = listenTo("orders:1", list);
  const leavePopUp = listenTo("orders:1", popUp);
  await settle();
  expect(channels).toHaveLength(1);

  channels[0].change();
  expect([list, popUp].map((one) => one.mock.calls.length)).toEqual([1, 1]);

  // The connection stays while the other one still listens.
  leaveList();
  expect(removeChannel).not.toHaveBeenCalled();
  channels[0].change();
  expect(list).toHaveBeenCalledTimes(1);
  expect(popUp).toHaveBeenCalledTimes(2);
  leavePopUp();
  expect(removeChannel).toHaveBeenCalledTimes(1);
});

test("connects again after the server closed it, and says that something may have changed", async () => {
  const changed = vi.fn();
  const leave = listenTo("orders:1", changed);
  await settle();
  channels[0].say("SUBSCRIBED");
  expect(changed).toHaveBeenCalledTimes(1);

  channels[0].say("CLOSED");
  await vi.advanceTimersByTimeAsync(5_000);
  expect(channels).toHaveLength(2);
  channels[1].say("SUBSCRIBED");
  expect(changed).toHaveBeenCalledTimes(2);

  // Leaving the old one must not count as closed once more.
  await vi.advanceTimersByTimeAsync(60_000);
  expect(channels).toHaveLength(2);
  leave();
});

test("does not connect when everyone left before it was ready, and does afterwards", async () => {
  listenTo("orders:1", vi.fn())();
  await settle();
  expect(channels).toHaveLength(0);

  const leave = listenTo("orders:1", vi.fn());
  await settle();
  expect(channels).toHaveLength(1);
  leave();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(channels).toHaveLength(1);
});
