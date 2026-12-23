import { expect, it } from "vitest";
import {
  commonWeights,
  lastStep,
  stepOf,
  weightAt,
  weightPrice,
} from "./weight";

const tomatoes = { min_qty: 0.25, max_qty: 10, step: 0.25 };

it("only gives weights on a step, from the smallest to the largest", () => {
  const small = { min_qty: 0.1, max_qty: 0.7, step: 0.2 };
  const all = Array.from({ length: lastStep(small) + 1 }, (_, step) =>
    weightAt(small, step),
  );
  expect(all).toEqual([0.1, 0.3, 0.5, 0.7]);
});

it("stops before a largest weight that lies between two steps", () => {
  const uneven = { min_qty: 0.5, max_qty: 2.2, step: 0.5 };
  expect(weightAt(uneven, lastStep(uneven))).toBe(2);
});

it("stays in the range", () => {
  expect(weightAt(tomatoes, -1)).toBe(0.25);
  expect(weightAt(tomatoes, 1000)).toBe(10);
});

it("knows a weight this product is not sold in", () => {
  expect(stepOf(tomatoes, 0.75)).toBe(2);
  expect(stepOf(tomatoes, 0.8)).toBeNull();
  expect(stepOf(tomatoes, 0)).toBeNull();
  expect(stepOf(tomatoes, 10.25)).toBeNull();
});

it("only suggests common weights that are on a step", () => {
  expect(commonWeights({ min_qty: 0.5, max_qty: 5, step: 0.5 })).toEqual([
    0.5, 1, 2, 5,
  ]);
  expect(commonWeights({ min_qty: 0.3, max_qty: 0.9, step: 0.3 })).toEqual([]);
});

it("works out the price in whole paise", () => {
  expect(weightPrice(4000, 0.75)).toBe(3000);
  expect(weightPrice(3333, 0.25)).toBe(833);
  expect(weightPrice(4990, 0.25)).toBe(1248);
});
