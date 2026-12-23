import { afterEach, expect, it, vi } from "vitest";
import { readPhone, writePhone } from "./phone-storage";

afterEach(() => vi.unstubAllGlobals());

it("remembers the newest text when the phone is full", () => {
  let isFull = true;
  const saved = new Map([["cart", "old"]]);
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, text: string) => {
      if (isFull) throw new Error("QuotaExceededError");
      saved.set(key, text);
    },
    removeItem: (key: string) => saved.delete(key),
  });

  writePhone("cart", "new");
  expect(readPhone("cart")).toBe("new");

  isFull = false;
  writePhone("cart", "newer");
  expect(readPhone("cart")).toBe("newer");
  expect(saved.get("cart")).toBe("newer");

  writePhone("cart", null);
  expect(readPhone("cart")).toBeNull();
});

it("works when storage is blocked", () => {
  vi.stubGlobal("localStorage", undefined);
  writePhone("cart", "text");
  expect(readPhone("cart")).toBe("text");
  writePhone("cart", null);
  expect(readPhone("cart")).toBeNull();
});
