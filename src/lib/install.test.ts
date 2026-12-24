import { expect, test } from "vitest";
import { isApplePhone } from "./install";

const device = (userAgent: string, maxTouchPoints: number) =>
  isApplePhone({ userAgent, maxTouchPoints });

test("shows the steps for an iPhone and an iPad only", () => {
  expect(device("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)", 5)).toBe(true);
  expect(device("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5)).toBe(
    true,
  );
  expect(device("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0)).toBe(
    false,
  );
  expect(device("Mozilla/5.0 (Linux; Android 14)", 5)).toBe(false);
});
