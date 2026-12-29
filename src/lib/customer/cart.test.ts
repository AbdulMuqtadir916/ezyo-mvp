import { expect, it } from "vitest";
import { writePhone } from "@/lib/phone-storage";
import {
  parseCart,
  readFulfilment,
  saveCart,
  withLine,
  type CartLine,
} from "./cart";

const medium: CartLine = {
  productId: "shirt",
  sizeId: "m",
  mode: "size",
  amount: 1,
};
const large: CartLine = {
  productId: "shirt",
  sizeId: "l",
  mode: "size",
  amount: 2,
};

it("keeps the sizes of one product apart", () => {
  expect(withLine([medium], large)).toEqual([medium, large]);
});

it("replaces a line in its place, and takes it out at 0", () => {
  const more = { ...medium, amount: 3 };
  expect(withLine([medium, large], more)).toEqual([more, large]);
  expect(withLine([medium, large], { ...medium, amount: 0 })).toEqual([large]);
});

it("reads back what was saved, and nothing else", () => {
  expect(parseCart(JSON.stringify([medium]))).toEqual([medium]);
  expect(parseCart("")).toEqual([]);
  expect(parseCart("{oops")).toEqual([]);
  expect(parseCart('{"a":1}')).toEqual([]);
  expect(
    parseCart(
      JSON.stringify([
        null,
        { ...medium, amount: -1 },
        { ...medium, mode: undefined },
        large,
      ]),
    ),
  ).toEqual([large]);
});

it("keeps the choice for a pickup until the cart is empty", () => {
  expect(readFulfilment("shop")).toBe("delivery");
  writePhone("ezyo.fulfilment.shop", "pickup");
  saveCart("shop", [medium]);
  expect(readFulfilment("shop")).toBe("pickup");
  expect(readFulfilment("another-shop")).toBe("delivery");
  saveCart("shop", []);
  expect(readFulfilment("shop")).toBe("delivery");
});
