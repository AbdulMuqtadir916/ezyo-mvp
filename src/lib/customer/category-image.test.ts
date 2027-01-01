import { existsSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { categoryImage } from "./category-image";

vi.mock("@/lib/shop/photos", () => ({
  photoUrl: (path: string) => `https://photos.test/${path}`,
}));

it.each([
  ...["Grocery", "Meat and fish", "Bakery", "Dairy", "Fruits"],
  ...["Food", "General", "Restaurant"],
])("%s has a picture that exists", (name) => {
  expect(existsSync(`public${categoryImage(name, null)}`)).toBe(true);
});

it("has none for other kinds of shops", () => {
  expect(categoryImage("Fashion", null)).toBeNull();
});

it("shows the uploaded picture first", () => {
  expect(categoryImage("Bakery", "ezyo/a.jpg")).toBe(
    "https://photos.test/ezyo/a.jpg",
  );
});
