import { beforeEach, expect, it, vi } from "vitest";
import {
  checkItemDraft,
  countLine,
  draftAfter,
  howItIsSold,
  listNodeAdder,
  nextDraft,
  takeOverNew,
  toItemDraft,
  type ListItem,
} from "./ezyo-lists";

const rpc = vi.fn();
vi.mock("@/lib/supabase/client", () => ({
  getSupabase: () => ({
    rpc: (name: string, details: unknown) => ({
      throwOnError: async () => ({ data: await rpc(name, details) }),
    }),
  }),
}));
beforeEach(() => rpc.mockReset());

const curryCut: ListItem = {
  id: "curry",
  name: "Mutton curry cut",
  image_urls: [],
  published_at: null,
  list_item: {
    brand: null,
    unit: "kg",
    variant_mode: "weight",
    mrp: null,
    barcode: null,
    size_template_id: null,
    sizes: [],
    min_qty: 0.5,
    max_qty: 5,
    step: 0.25,
  },
};

it("gives an item back as it was", () => {
  expect(checkItemDraft(toItemDraft(curryCut)).details).toEqual({
    brand: null,
    unit: "kg",
    variant_mode: "weight",
    min_qty: 0.5,
    max_qty: 5,
    step: 0.25,
  });
});

it("keeps the way of selling for the next item, but not what belongs to one", () => {
  const next = draftAfter(curryCut);
  expect(next).toMatchObject({ name: "", mode: "weight", min: "0.5" });
  const pack = { ...next, mode: "none" as const, unit: "pack", mrp: "45" };
  expect(nextDraft({ ...pack, barcode: "89012345", brand: "Amul" })).toEqual({
    ...pack,
    mrp: "",
    barcode: "",
    brand: "",
  });
});

it("says what is wrong with an item", () => {
  const empty = draftAfter(undefined);
  expect(checkItemDraft({ ...empty, unit: "" }).problems).toEqual({
    name: "Enter a name.",
    unit: "Enter a unit, such as piece or pack.",
  });
  const eggs = { ...empty, name: "Eggs, 6" };
  expect(
    checkItemDraft({ ...eggs, mrp: "abc", barcode: "123" }).problems,
  ).toEqual({
    mrp: "Enter an amount such as 299 or 299.50.",
    barcode: "A barcode has 8, 12, 13 or 14 digits.",
  });
  expect(
    checkItemDraft({ ...eggs, mode: "weight", min: "5", max: "1" }).problems,
  ).toEqual({ max: "This can't be less than the smallest amount." });
  expect(checkItemDraft({ ...eggs, mode: "size" }).problems).toEqual({
    sizeList: "Pick a type of size.",
  });
});

it("sends the MRP in paise and the barcode without spaces", () => {
  const draft = { ...draftAfter(undefined), name: "Ghee", mrp: "299.50" };
  expect(
    checkItemDraft({ ...draft, barcode: "8901 2345 67890" }).details,
  ).toMatchObject({ mrp: 29950, barcode: "8901234567890" });
});

it("says how an item is sold and how many are drafts", () => {
  expect(howItIsSold(curryCut.list_item)).toBe("0.5 to 5 kg, in steps of 0.25");
  expect(countLine({ items: 0, published: 0 })).toBe("No items yet");
  expect(countLine({ items: 24, published: 0 })).toBe("24 items, all drafts");
  expect(countLine({ items: 24, published: 23 })).toBe("24 items, 1 draft");
  expect(countLine({ items: 1, published: 1 })).toBe("1 item, published");
});

it("saves the changes when an earlier try may have arrived", async () => {
  const add = listNodeAdder();
  const node = { id: "new", listId: "meat", parentId: null, name: "Fsh" };
  rpc.mockRejectedValueOnce(new Error("Failed to fetch"));
  await expect(add(node)).rejects.toThrow();
  await add({ ...node, name: "Fish" });
  expect(rpc.mock.calls.map(([name]) => name)).toEqual([
    "add_list_category",
    "add_list_category",
    "edit_list_node",
  ]);
  expect(rpc.mock.lastCall?.[1]).toMatchObject({
    node_id: "new",
    name: "Fish",
  });
});

it("keeps what is typed while the list loads again", () => {
  const saved = toItemDraft(curryCut);
  const sent = { ...saved, name: "Mutton curry" };
  const now = { ...saved, name: "Mutton curry", brand: "Ezyo" };

  // Typed on after the save: that stays, and the new brand comes in.
  const typing = { ...sent, name: "Mutton curry pieces" };
  expect(takeOverNew(typing, { saved, now, sent })).toEqual({
    ...now,
    name: "Mutton curry pieces",
  });
  // Nothing typed since: the list wins, also when the server tidied the text.
  const spaced = { ...sent, name: "Mutton curry " };
  expect(takeOverNew(spaced, { saved, now, sent: spaced })).toEqual(now);
  expect(takeOverNew(saved, { saved, now })).toEqual(now);
});
