import { expect, it } from "vitest";
import { BOXES, describeJob, ROLES, tick, type Box } from "./staff";

const all = BOXES.map(({ box }) => box);
const boxesOf = (label: string) =>
  ROLES.find((role) => role.label === label)?.boxes;

it("starts with the boxes from the spec", () => {
  expect(boxesOf("Order handler")).toEqual([
    "orders.view",
    "orders.accept",
    "orders.update",
    "alerts",
  ]);
  expect(boxesOf("Catalogue manager")).toEqual([
    "catalogue.edit",
    "stock.edit",
  ]);
  expect(boxesOf("Manager")).toEqual(all);
});

it.each<Box>(["orders.accept", "orders.update", "alerts"])(
  "ticks See orders together with %s",
  (box) => expect(tick([], box, true)).toEqual(["orders.view", box]),
);

it("unticks everything about orders together with See orders", () => {
  expect(tick(all, "orders.view", false)).toEqual([
    "catalogue.edit",
    "stock.edit",
  ]);
});

it("changes only the one box otherwise", () => {
  expect(tick(["stock.edit"], "catalogue.edit", true)).toEqual([
    "catalogue.edit",
    "stock.edit",
  ]);
  expect(tick(["stock.edit"], "stock.edit", true)).toEqual(["stock.edit"]);
  expect(tick(all, "alerts", false)).toEqual(
    all.filter((box) => box !== "alerts"),
  );
  expect(tick([], "stock.edit", false)).toEqual([]);
});

it.each([
  [null, "Owner of Fresh Basket"],
  ["order_handler", "Order handler at Fresh Basket"],
  ["catalogue_manager", "Catalogue manager at Fresh Basket"],
  ["manager", "Manager at Fresh Basket"],
] as const)("says what someone is in their shop: %s", (role, text) => {
  expect(describeJob({ name: "Fresh Basket", role })).toBe(text);
});
