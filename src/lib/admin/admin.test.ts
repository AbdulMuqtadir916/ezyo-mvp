import { expect, test } from "vitest";
import {
  categoryNameProblem,
  newShopCategory,
  toFindWords,
} from "./categories";
import { retell } from "./retell";
import { settingProblem } from "./settings";
import {
  checkShop,
  isNamedOwner,
  toCode,
  toShopForm,
  type AdminShop,
  type ShopForm,
} from "./shops";

const form: ShopForm = {
  name: " Fresh Basket ",
  code: "fresh-basket",
  categoryId: "groceries",
  ownerPhone: "98765 43210",
  ownerName: "",
  address: "Test street 1",
  amount: "499",
  pin: { lat: 17.4, lng: 78.4, zoom: 17 },
};

test("a shop is saved with the number in full and the amount in paise", () => {
  expect(checkShop(form).shop).toEqual({
    code: "fresh-basket",
    name: "Fresh Basket",
    shop_category_id: "groceries",
    address: "Test street 1",
    lat: 17.4,
    lng: 78.4,
    owner_phone: "+919876543210",
    owner_name: null,
    monthly_amount: 49900,
  });
});

test("a free month is possible, an empty amount is not", () => {
  expect(checkShop({ ...form, amount: "0" }).shop?.monthly_amount).toBe(0);
  expect(checkShop({ ...form, amount: "" }).errors).toHaveProperty("amount");
});

test("an empty form says what is missing", () => {
  expect(Object.keys(checkShop(toShopForm()).errors ?? {}).sort()).toEqual([
    "address",
    "amount",
    "categoryId",
    "code",
    "name",
    "ownerPhone",
    "pin",
  ]);
});

test("a new owner does not get the name of the one before", () => {
  const shop: AdminShop = {
    id: "shop",
    code: "fresh-basket",
    name: "Fresh Basket",
    address: "Test street 1",
    lat: 17.4,
    lng: 78.4,
    shop_category_id: "groceries",
    category: { name: "Grocery" },
    owner: { name: "First owner", phone: "+919876543210" },
    subscription: null,
  };
  const changed = {
    ...toShopForm(shop),
    ownerPhone: "98765 43211",
    amount: "499",
  };
  expect(checkShop(changed).shop?.owner_name).toBeNull();
  // The form asks for a name as soon as it is another number.
  expect(isNamedOwner(shop, "98765 43210")).toBe(true);
  expect(isNamedOwner(shop, changed.ownerPhone)).toBe(false);
  expect(isNamedOwner(undefined, "")).toBe(false);
});

test("the code follows the rule of the database", () => {
  for (const code of ["ab", "Fresh", "a--b", "-abc", "a b c", "x".repeat(41)]) {
    expect(checkShop({ ...form, code }).errors).toHaveProperty("code");
  }
});

test("suggests a code for a name", () => {
  expect(toCode("Fresh Basket & Co.")).toBe("fresh-basket-co");
  expect(toCode("Café Sam's  ")).toBe("cafe-sams");
  expect(toCode(`${"a".repeat(39)} b`)).toBe("a".repeat(39));
});

test("a waiting time is a whole number of minutes", () => {
  for (const wrong of ["", "0", "-5", "1.5", "1000", "ten"]) {
    expect(settingProblem("minutes", wrong)).toBeDefined();
  }
  expect(settingProblem("minutes", " 20 ")).toBeUndefined();
  expect(settingProblem("upi", "ezyo@example")).toBeUndefined();
  expect(settingProblem("upi", "ezyo")).toBeDefined();
});

test("a category has a name of its own, whatever the capitals", () => {
  expect(categoryNameProblem(" grocery ", ["Grocery"])).toBeDefined();
  expect(categoryNameProblem(" ", [])).toBeDefined();
  expect(categoryNameProblem("Flowers", ["Grocery"])).toBeUndefined();
});

test("gives a refusal of the database words, and leaves other errors alone", async () => {
  const words = { "23503": "Still used." };
  await expect(
    retell(Promise.reject({ code: "23503" }), words),
  ).rejects.toMatchObject({ code: "PT422", message: "Still used." });
  const other = { code: "42501" };
  await expect(retell(Promise.reject(other), words)).rejects.toBe(other);
});

test("a new category comes after the others", () => {
  const first = newShopCategory([]);
  expect(first).toMatchObject({ sort_order: 1, is_hidden: false });
  expect(newShopCategory([{ ...first, sort_order: 7 }]).sort_order).toBe(8);
});

test("words are separated by commas", () => {
  expect(toFindWords(" Milk, dairy,, milk , ice cream")).toEqual([
    "milk",
    "dairy",
    "ice cream",
  ]);
  expect(toFindWords(" , ")).toEqual([]);
});
