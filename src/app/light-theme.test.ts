import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const read = (file: string) => readFileSync(`src/app/${file}`, "utf8");
const varsIn = (css: string) =>
  new Map(
    [...css.matchAll(/^\s*(--color-[\w-]+):\s*([^;]+);/gm)].map((m) => [
      m[1],
      m[2],
    ]),
  );
const block = (name: string) =>
  varsIn(read("light-theme.css").split(`.${name} {`)[1].split("}")[0]);

const light = block("theme-light");
const navy = block("theme-navy");
const base = varsIn(read("globals.css"));

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(one: string, two: string) {
  const [dark, bright] = [luminance(one), luminance(two)].sort((a, b) => a - b);
  return (bright + 0.05) / (dark + 0.05);
}

it("navy parts have the tokens of globals.css", () => {
  for (const [name, value] of navy) expect(value, name).toBe(base.get(name));
});

it("both themes change the same tokens", () => {
  expect([...light.keys()]).toEqual([...navy.keys()]);
});

it.each([
  "fg",
  "fg-secondary",
  "fg-tertiary",
  "fg-placeholder",
  "fg-brand",
  "error",
  "warning",
])("%s can be read on every light background", (name) => {
  for (const background of ["app", "app-alt", "surface-1", "surface-2"]) {
    const ratio = contrast(
      light.get(`--color-${name}`)!,
      light.get(`--color-${background}`)!,
    );
    expect(ratio, background).toBeGreaterThan(4.5);
  }
});
