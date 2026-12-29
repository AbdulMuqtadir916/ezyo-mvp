import { beforeEach, expect, it, vi } from "vitest";

const started = vi.hoisted(() => [] as string[]);
/** The files that were asked for, and whether there is a connection. */
const files = vi.hoisted(() => ({ asked: [] as string[], areThere: true }));
vi.mock("@/lib/sounds", async (original) => ({
  ...(await original<object>()),
  startSound: (_context: unknown, id: string, earliest?: number) => {
    started.push(earliest ? `${id} at ${earliest}` : id);
    return { until: 3, end: () => started.push(`${id} ends`) };
  },
  loadSound: async (_context: unknown, id: string) => {
    if (id !== "siren") return;
    files.asked.push(id);
    if (!files.areThere) throw new Error("Offline");
  },
}));

let phone: Map<string, string>;
let now = 0;
/** The app as it opens: with what the phone has saved, and still silent. */
async function open() {
  vi.resetModules();
  return import("./use-sound");
}

beforeEach(() => {
  started.length = 0;
  files.asked = [];
  files.areThere = true;
  now = 0;
  phone = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => phone.get(key) ?? null,
    setItem: (key: string, value: string) => phone.set(key, value),
  });
  vi.stubGlobal(
    "AudioContext",
    class {
      state = "suspended";
      get currentTime() {
        return now;
      }
      async resume() {
        this.state = "running";
      }
      async suspend() {
        this.state = "suspended";
      }
      addEventListener() {}
      removeEventListener() {}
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

it("ends the alarm when someone taps the page, but not in its first second", async () => {
  let tap = () => {};
  vi.stubGlobal("document", {
    addEventListener: (_type: string, listener: () => void) => {
      tap = listener;
    },
    removeEventListener: () => {},
  });
  const { ring, turnOn } = await open();
  const turnOff = turnOn(() => {});
  now = 5;
  ring("shop");
  now = 5.5;
  tap();
  expect(started).toEqual(["alarm"]);
  now = 7;
  tap();
  tap();
  expect(started).toEqual(["alarm", "alarm ends"]);
  ring("shop");
  turnOff();
  expect(started).toEqual(["alarm", "alarm ends", "alarm", "alarm ends"]);
});

it("gets the siren ready for a shop that has picked it, and only then", async () => {
  vi.stubGlobal("document", {
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  (await open()).turnOn(() => {});
  expect(files.asked).toEqual([]);

  phone.set("ezyo.sound.shop", "siren");
  files.areThere = false;
  const { ring, turnOn } = await open();
  turnOn(() => {});
  turnOn(() => {});
  expect(files.asked).toHaveLength(1);
  // Every order tries again. What rings without the file is up to `startSound`.
  ring("shop");
  expect(started).toEqual(["siren"]);
  expect(files.asked).toHaveLength(2);
});

it("says so when a sound that someone taps can't be loaded", async () => {
  files.areThere = false;
  const { tryOut } = await open();
  await expect(tryOut("siren")).rejects.toThrow("Offline");
  expect(started).toEqual([]);
});

it("stays silent until the person has tapped the page", async () => {
  const { ring, tryOut } = await open();
  ring("customer");
  expect(started).toEqual([]);
  await tryOut("wood");
  expect(started).toEqual(["wood"]);
});
