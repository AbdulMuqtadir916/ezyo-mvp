import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");
const doc = readFileSync("docs/09-design-system.md", "utf8");

const cssVars = new Map(
  [...css.matchAll(/^\s*(--[\w-]+):\s*([^;]+);/gm)].map((m) => [m[1], m[2]]),
);

/** Rows of the table under a "## heading" in docs/09-design-system.md. */
function tableRows(heading: string) {
  const section = doc.split(`## ${heading}\n`)[1].split("\n## ")[0];
  return section
    .split("\n")
    .filter((line) => line.startsWith("|"))
    .slice(2)
    .map((line) =>
      line
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.trim()),
    );
}

function cssColourName(token: string) {
  return token
    .replace(/^color\.bg\./, "")
    .replace(/^color\.border\.surface$/, "line")
    .replace(/^color\.border\./, "line.")
    .replace(/^color\.(error|warning|info)\.base$/, "$1")
    .replace(/^color\./, "")
    .replace(/^text\.primary$/, "fg")
    .replace(/^text\./, "fg.")
    .replaceAll(".", "-");
}

/** "#FFF" style and rgba() values as comparable [r, g, b, a]. */
function rgba(value: string) {
  const hex = value.match(/^#([0-9a-f]{6})$/i)?.[1];
  if (hex) {
    return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)).concat(1);
  }
  const numbers = value.match(/^rgba\((.+)\)$/)?.[1].split(",").map(Number);
  if (!numbers) throw new Error(`Not a colour: ${value}`);
  return numbers;
}

const remToPx = (value: string | undefined) => parseFloat(value ?? "") * 16;

describe("design tokens match docs/09-design-system.md", () => {
  const colours = tableRows("Colour tokens");
  const type = tableRows("Type scale");

  it("finds both tables", () => {
    expect(colours.length).toBeGreaterThan(20);
    expect(type).toHaveLength(12);
  });

  it.each(colours)("%s is %s", (token, value) => {
    const actual = cssVars.get(`--color-${cssColourName(token)}`);
    expect(actual, `${token} is missing from globals.css`).toBeDefined();
    expect(rgba(actual!)).toEqual(rgba(value));
  });

  it.each(type)("%s is %s, weight %s", (token, sizes, weight) => {
    const name = `--${token.replaceAll(".", "-")}`;
    const [size, lineHeight] = sizes.split(" / ").map(Number);
    expect(remToPx(cssVars.get(name))).toBe(size);
    expect(remToPx(cssVars.get(`${name}--line-height`))).toBe(lineHeight);
    expect(cssVars.get(`${name}--font-weight`)).toBe(weight);
  });
});
