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
let now = 0;
/** The app as it opens: with what the phone has saved, and still silent. */
async function open() {
  vi.resetModules();
  return import("./use-sound");
}

beforeEach(() => {
  started.length = 0;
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
  phone.set("ezyo.sound.customer", "siren");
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

it("lets only shops select the siren and restores it for incoming orders", async () => {
  const { SOUNDS_FOR, chooseSound, tryOut } = await open();
  expect(SOUNDS_FOR.shop).toContain("siren");
  expect(SOUNDS_FOR.customer).not.toContain("siren");
  await tryOut("siren");
  chooseSound("shop", "siren");
  const { chosenSound, ring, tryOut: preview } = await open();
  expect(chosenSound("shop")).toBe("siren");
  await preview("bell");
  ring("shop");
  expect(started).toEqual(["siren", "bell", "bell ends", "siren"]);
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

it("stays silent until the person has tapped the page", async () => {
  const { ring, tryOut } = await open();
  ring("customer");
  expect(started).toEqual([]);
  await tryOut("wood");
  expect(started).toEqual(["wood"]);
});
