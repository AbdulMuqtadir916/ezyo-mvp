import { expect, it } from "vitest";
import { parseCart, withLine, type CartLine } from "./cart";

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
