import { describe, expect, it } from "vitest";
import { circleView, zoomToFit } from "./map-scale";

const HYDERABAD = 17.4;

describe("circleView", () => {
  it("fits any distance, and fills at least half of the space", () => {
    for (const km of [0.1, 0.5, 1, 2.5, 3, 5, 10, 25, 100]) {
      const { width } = circleView(km, 200, HYDERABAD);
      expect(width).toBeLessThanOrEqual(200);
      expect(width).toBeGreaterThan(100);
    }
  });

  it("knows how wide 5 km are", () => {
    // At zoom 11, one pixel is about 73 metres in Hyderabad.
    const { zoom, width } = circleView(5, 200, HYDERABAD);
    expect(zoom).toBe(11);
    expect(width).toBeCloseTo(137, 0);
  });
});

it("goes further away for something larger", () => {
  expect(zoomToFit(300, 288, HYDERABAD)).toBe(17);
  expect(zoomToFit(1200, 288, HYDERABAD)).toBe(15);
});
