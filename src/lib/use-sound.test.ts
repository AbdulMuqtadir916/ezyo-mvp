import { beforeEach, expect, it, vi } from "vitest";

const started = vi.hoisted(() => [] as string[]);
vi.mock("@/lib/sounds", async (original) => ({
  ...(await original<object>()),
  startSound: (_context: unknown, id: string, earliest?: number) => {
    started.push(earliest ? `${id} at ${earliest}` : id);
    return { until: 3, end: () => started.push(`${id} ends`) };
  },
}));

let phone: Map<string, string>;
/** The app as it opens: with what the phone has saved, and still silent. */
async function open() {
  vi.resetModules();
  return import("./use-sound");
}

beforeEach(() => {
  started.length = 0;
  phone = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => phone.get(key) ?? null,
    setItem: (key: string, value: string) => phone.set(key, value),
  });
  vi.stubGlobal(
    "AudioContext",
    class {
      state = "suspended";
      async resume() {
        this.state = "running";
      }
    },
  );
});

it("plays the alarm for a shop and a softer one for a customer, until another is picked", async () => {
  const { chosenSound } = await open();
  expect(chosenSound("shop")).toBe("alarm");
  expect(chosenSound("customer")).toBe("ezyo");
  // From an older or newer version of the app, and one that customers can't pick.
  phone.set("ezyo.sound.shop", "trumpet");
  phone.set("ezyo.sound.customer", "alarm");
  expect(chosenSound("shop")).toBe("alarm");
  expect(chosenSound("customer")).toBe("ezyo");
});

it("still knows the choice when Ezyo opens again", async () => {
  (await open()).chooseSound("shop", "door");
  const { chosenSound, tryOut, ring } = await open();
  expect(chosenSound("shop")).toBe("door");
  expect(chosenSound("customer")).toBe("ezyo");
  await tryOut("bell");
  ring("shop");
  expect(started).toEqual(["bell", "bell ends", "door"]);
});

it("does not cut off the alarm of a shop for a customer's sound", async () => {
  const { ring, tryOut } = await open();
  await tryOut("wood");
  ring("shop");
  ring("customer");
  expect(started).toEqual(["wood", "wood ends", "alarm", "ezyo"]);
});

it("ends a sound that was tried, but not the one for a real order", async () => {
  const { ring, stopTrying, tryOut } = await open();
  await tryOut("bell");
  stopTrying();
  expect(started).toEqual(["bell", "bell ends"]);

  await tryOut("bell");
  ring("shop");
  stopTrying();
  expect(started).toContain("alarm");
  expect(started).not.toContain("alarm ends");
});

it("lets a sound that someone tries wait until the one of a real order is over", async () => {
  const { ring, tryOut } = await open();
  await tryOut("wood");
  ring("shop");
  await tryOut("bell");
  expect(started).toEqual(["wood", "wood ends", "alarm", "bell at 3"]);
});

it("does not start a sound after the sheet has closed", async () => {
  const { ring, stopTrying, tryOut } = await open();
  const isTrying = tryOut("bell");
  stopTrying();
  await isTrying;
  expect(started).toEqual([]);

  // Only the last one that was tapped, and none when an order came in.
  await Promise.all([tryOut("bell"), tryOut("door")]);
  expect(started).toEqual(["door"]);
  const isLate = tryOut("wood");
  ring("shop");
  await isLate;
  expect(started).toEqual(["door", "door ends", "alarm"]);
});

it("stays silent until the person has tapped the page", async () => {
  const { ring, tryOut } = await open();
  ring("customer");
  expect(started).toEqual([]);
  await tryOut("wood");
  expect(started).toEqual(["wood"]);
});
