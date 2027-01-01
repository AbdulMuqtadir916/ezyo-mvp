import { describe, expect, it } from "vitest";
import {
  byCategory,
  countTicked,
  pricedBy,
  setTick,
  type Ticks,
  type WaitingItem,
} from "./ezyo-list";

// Meat (5) > Mutton (3) > Chops, Liver, Ribs; Meat > Fish (2)
const meat = { id: "meat", available: 5 };
const mutton = { id: "mutton", available: 3 };
const fish = { id: "fish", available: 2 };
const chops = { id: "chops", available: 1 };
const all: Ticks = { start: true, changed: new Map() };
const none: Ticks = { start: false, changed: new Map() };

const counts = (ticks: Ticks) => [
  countTicked(ticks, meat, []),
  countTicked(ticks, mutton, ["meat"]),
  countTicked(ticks, fish, ["meat"]),
  countTicked(ticks, chops, ["meat", "mutton"]),
];
const sent = ({ changed }: Ticks) =>
  Object.fromEntries([...changed].map(([id, { on }]) => [id, on]));

describe("the ticks", () => {
  it("start with everything or nothing", () => {
    expect(counts(all)).toEqual([5, 3, 2, 1]);
    expect(counts(none)).toEqual([0, 0, 0, 0]);
  });

  it("count one item less in every category above it", () => {
    const ticks = setTick(all, chops, ["meat", "mutton"], false);
    expect(counts(ticks)).toEqual([4, 2, 2, 0]);
  });

  it("follow the nearest one", () => {
    const noMutton = setTick(all, mutton, ["meat"], false);
    expect(counts(noMutton)).toEqual([2, 0, 2, 0]);
    const butChops = setTick(noMutton, chops, ["meat", "mutton"], true);
    expect(counts(butChops)).toEqual([3, 1, 2, 1]);
    expect(sent(butChops)).toEqual({ mutton: false, chops: true });
  });

  it("of a category go for everything inside", () => {
    const noChops = setTick(all, chops, ["meat", "mutton"], false);
    expect(sent(setTick(noChops, mutton, ["meat"], true))).toEqual({});
    const nothing = setTick(noChops, meat, [], false);
    expect(sent(nothing)).toEqual({ meat: false });
    expect(counts(nothing)).toEqual([0, 0, 0, 0]);
  });

  it("are forgotten when they are back as they were", () => {
    const ticks = setTick(none, chops, ["meat", "mutton"], true);
    expect(counts(ticks)).toEqual([1, 1, 0, 1]);
    expect(sent(setTick(ticks, chops, ["meat", "mutton"], false))).toEqual({});
  });
});

describe("what needs a price", () => {
  const item = (name: string, path: WaitingItem["path"]): WaitingItem => ({
    id: name,
    name,
    path,
    image_urls: [],
    variant_mode: "none",
    unit: "pack",
    sizes: [],
    min_qty: null,
    max_qty: null,
    step: null,
  });

  it("is under its categories", () => {
    const path = [
      { id: "1", name: "Mutton" },
      { id: "2", name: "With bones" },
    ];
    const groups = byCategory([
      item("Chops", path),
      item("Ribs", path),
      item("Keema", [path[0], { id: "3", name: "Boneless" }]),
      item("Eggs", []),
    ]);
    expect(
      groups.map(({ title, items, parts }) => [
        title,
        items.length,
        parts.map((part) => [part.title, part.items.length]),
      ]),
    ).toEqual([
      [
        "Mutton",
        3,
        [
          ["With bones", 2],
          ["Boneless", 1],
        ],
      ],
      ["", 1, [["", 1]]],
    ]);
  });

  it("says what the price is for", () => {
    expect(pricedBy({ variant_mode: "weight", unit: "kg" })).toBe("kg");
    expect(pricedBy({ variant_mode: "size", unit: "piece" })).toBe("size");
  });
});
