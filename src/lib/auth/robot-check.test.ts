import type { Auth } from "firebase/auth";
import { beforeEach, expect, it, vi } from "vitest";

const happened: string[] = [];
let load: () => void;
let pass: () => void;

vi.mock("firebase/auth", () => ({
  // The parts of the real one that matter here: it renders once, a check that waits for that
  // goes on after clear(), and everything else is refused then.
  RecaptchaVerifier: class {
    isCleared = false;
    loaded = new Promise<number>((resolve) => {
      load = () => resolve(7);
    });
    constructor(_auth: Auth, _box: unknown, options: { callback: () => void }) {
      pass = options.callback;
    }
    render() {
      return this.isCleared
        ? Promise.reject(new Error("cleared"))
        : this.loaded;
    }
    async verify() {
      await this.render();
      happened.push("puzzle");
    }
    clear() {
      if (this.isCleared) throw new Error("cleared");
      this.isCleared = true;
    }
  },
}));

import { startRobotCheck } from "./robot-check";

const start = () =>
  startRobotCheck(
    {} as Auth,
    { appendChild: (box: unknown) => box } as unknown as HTMLElement,
  );
const allDone = () => new Promise((resolve) => setTimeout(resolve));

beforeEach(() => {
  happened.length = 0;
  vi.stubGlobal("document", {
    createElement: () => ({ remove: () => happened.push("element removed") }),
  });
  vi.stubGlobal("window", {
    grecaptcha: { reset: (id: number) => happened.push(`closed ${id}`) },
  });
});

it("closes the puzzle when the person leaves", async () => {
  const check = start();
  load();
  await check.verifier.verify();
  expect(check.stop()).toBe(true);
  await allDone();
  expect(happened).toEqual(["puzzle", "closed 7", "element removed"]);
});

it("closes it as soon as it comes up when the check was still loading", async () => {
  const check = start();
  void check.verifier.verify();
  expect(check.stop()).toBe(true);
  await allDone();
  expect(happened).toEqual([]);
  load();
  await allDone();
  expect(happened).toEqual(["puzzle", "closed 7", "element removed"]);
});

it("lets the SMS go out once the check is passed", async () => {
  const check = start();
  load();
  pass();
  expect(check.stop()).toBe(false);
  await allDone();
  expect(happened).toEqual([]);
  check.end();
  expect(happened).toEqual(["element removed"]);
});
