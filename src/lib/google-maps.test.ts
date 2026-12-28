import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("@sentry/nextjs", () => ({ captureMessage: vi.fn() }));

type Script = { src: string; onerror: () => void; remove: () => void };
const scripts: Script[] = [];

beforeEach(() => {
  vi.resetModules();
  scripts.length = 0;
  vi.stubEnv("NEXT_PUBLIC_GOOGLE_MAPS_KEY", "made-up");
  vi.stubGlobal("window", {});
  vi.stubGlobal("google", { maps: { version: "made-up" } });
  vi.stubGlobal("document", {
    createElement: () => ({ remove: () => {} }),
    head: { append: (script: Script) => scripts.push(script) },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("loads Google's script once, however often it is asked for", async () => {
  const { loadGoogleMaps } = await import("./google-maps");
  const both = Promise.all([loadGoogleMaps(), loadGoogleMaps()]);
  window.ezyoMapsReady?.();
  expect(await both).toEqual([google.maps, google.maps]);
  await loadGoogleMaps();
  expect(scripts).toHaveLength(1);
});

it("does not tell Google which page somebody is on", async () => {
  const { loadGoogleMaps } = await import("./google-maps");
  void loadGoogleMaps();
  const { searchParams } = new URL(scripts[0].src);
  expect(searchParams.get("auth_referrer_policy")).toBe("origin");
});

it("tries again after it did not load", async () => {
  const { loadGoogleMaps } = await import("./google-maps");
  const first = loadGoogleMaps();
  scripts[0].onerror();
  await expect(first).rejects.toThrow("did not load");
  const second = loadGoogleMaps();
  window.ezyoMapsReady?.();
  expect(await second).toBe(google.maps);
  expect(scripts).toHaveLength(2);
});

it("says what is missing when there is no key", async () => {
  vi.stubEnv("NEXT_PUBLIC_GOOGLE_MAPS_KEY", "");
  const { loadGoogleMaps } = await import("./google-maps");
  await expect(loadGoogleMaps()).rejects.toThrow(
    "NEXT_PUBLIC_GOOGLE_MAPS_KEY is not set",
  );
  expect(scripts).toHaveLength(0);
});
