import { expect, test } from "vitest";
import { checkField, toFieldDraft, toFieldRow } from "./item-fields";

const spice = {
  ...toFieldDraft(),
  name: " Spice ",
  type: "choice" as const,
  choices: "Mild, Hot,, Medium ",
};

test("a list is saved in its order, with the choices that are no longer offered", () => {
  expect(toFieldRow({ ...spice, retired: ["Hot", "Gone"] })).toEqual({
    name: "Spice",
    help_text: "",
    field_type: "choice",
    choices: ["Mild", "Hot", "Medium"],
    retired_choices: ["Hot"],
    for_all_shops: true,
    shop_category_ids: [],
    show_to_customers: false,
  });
});

test("what belongs to another type or to some shops only is left out", () => {
  const row = toFieldRow({ ...spice, type: "text", categoryIds: ["bakery"] });
  expect(row).toMatchObject({ choices: [], shop_category_ids: [] });
});

test("an incomplete field says what is missing", () => {
  expect(
    Object.keys(
      checkField({ ...toFieldDraft(), type: "choice", isForAll: false }),
    ),
  ).toEqual(["name", "choices", "categories"]);
  expect(checkField({ ...spice, choices: "Hot", retired: ["Hot"] })).toEqual({
    choices: "Keep at least one choice that is offered.",
  });
});

test("a GST rate is a number and %", () => {
  expect(checkField({ ...spice, choices: "0%, 2.5%" }, "gst_rate")).toEqual({});
  expect(
    checkField({ ...spice, choices: "0%, 18" }, "gst_rate"),
  ).toHaveProperty("choices");
  expect(checkField(spice)).toEqual({});
});
