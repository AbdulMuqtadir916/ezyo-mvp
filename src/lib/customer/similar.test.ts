import { describe, expect, it } from "vitest";
import { findSimilar } from "./similar";

const PRODUCTS = [
  "Onions",
  "Tomatoes",
  "Potatoes",
  "Green chilli",
  "Coriander leaves",
  "Spinach",
  "Brinjal",
  "Cauliflower",
  "Bottle gourd",
  "Bananas",
  "Pomegranate",
  "Basmati rice 1 kg",
  "Sona masoori rice 5 kg",
  "Wheat atta 5 kg",
  "Toor dal",
  "Masoor dal",
  "Sugar 1 kg",
  "Turmeric powder",
  "Garam masala",
  "Sunflower oil 1 litre",
  "Coconut oil",
  "Toned milk 500 ml",
  "Toned milk 1 litre",
  "Paneer 200 g",
  "Butter",
  "Cheese slices",
  "Brown bread",
  "Cream biscuits",
  "Chocolate bar",
  "Tomato ketchup",
  "Instant noodles",
  "Orange juice",
  "Washing powder",
  "Shampoo",
  "Toothpaste",
  "Chicken curry cut",
  "Mutton keema",
  "Prawns",
  "Formal shirt",
  "Plain T-shirt",
  "Cotton trousers",
  "Kurta pyjama",
  "Silk saree",
  "Leggings",
  "Handkerchief",
  "Canvas shoes",
].map((name) => ({ name }));

const search = (typed: string) =>
  findSimilar(typed, PRODUCTS).map(({ name }) => name);

/** The ordinary search finds these. */
const isAsTyped = (typed: string) =>
  PRODUCTS.some(({ name }) => name.toLowerCase().includes(typed));

const at = (word: string, change: (index: number) => string) =>
  [...word].map((_, index) => change(index));
const lettersOf = (word: string) => word.toLowerCase().match(/[a-z]+/g) ?? [];

describe("every word of five letters and more, with a mistake at any place", () => {
  const kinds: [string, (word: string) => string[]][] = [
    [
      "a letter missing",
      (word) => at(word, (i) => word.slice(0, i) + word.slice(i + 1)),
    ],
    [
      "a letter twice",
      (word) => at(word, (i) => word.slice(0, i + 1) + word.slice(i)),
    ],
    [
      "another letter",
      (word) => at(word, (i) => `${word.slice(0, i)}x${word.slice(i + 1)}`),
    ],
    [
      "another vowel",
      (word) =>
        [..."aeiou"].flatMap((vowel) =>
          at(word, (i) =>
            /[aeiou]/.test(word[i])
              ? word.slice(0, i) + vowel + word.slice(i + 1)
              : word,
          ),
        ),
    ],
    [
      "two letters swapped",
      (word) =>
        at(
          word,
          (i) =>
            word.slice(0, i) +
            (word[i + 1] ?? "") +
            word[i] +
            word.slice(i + 2),
        ),
    ],
    [
      "one or more",
      (word) => [`${word}s`, `${word}es`, word.replace(/e?s$/, "")],
    ],
  ];

  it.each(kinds)("%s", (_, makeMistakes) => {
    const tried = PRODUCTS.flatMap(({ name }) =>
      lettersOf(name)
        .filter((word) => word.length > 4)
        .flatMap(makeMistakes)
        .filter((typed) => !isAsTyped(typed))
        .map((typed) => ({ typed, name })),
    );
    const missed = tried.filter(
      ({ typed, name }) => !search(typed).includes(name),
    );
    expect(tried.length).toBeGreaterThan(100);
    expect(missed).toEqual([]);
  });
});

it("does not mind one or more of something, also with a mistake", () => {
  expect(search("onoin")).toEqual(["Onions"]);
  expect(search("tamato")).toEqual(["Tomato ketchup", "Tomatoes"]);
  expect(search("shampoes")).toEqual(["Shampoo"]);
});

it("finds a word that is not typed to its end yet", () => {
  expect(search("tamat")).toContain("Tomatoes");
  expect(search("choklat")).toEqual(["Chocolate bar"]);
});

it("allows less in a short word, and nothing in a very short one", () => {
  expect(search("mlik")).toEqual(["Toned milk 500 ml", "Toned milk 1 litre"]);
  expect(search("oyl")).toEqual(["Sunflower oil 1 litre", "Coconut oil"]);
  expect(search("mxxk")).toEqual([]);
  expect(search("bt")).toEqual([]);
});

it("takes mistakes in several words, and words written together", () => {
  expect(search("basmathi ryce")).toEqual(["Basmati rice 1 kg"]);
  expect(search("choclate baar")).toEqual(["Chocolate bar"]);
  expect(search("tshirt")).toEqual(["Plain T-shirt"]);
  expect(search("toordal")).toEqual(["Toor dal"]);
  expect(search("sonamasuri")).toEqual(["Sona masoori rice 5 kg"]);
});

it("finds the product beside words nobody uses for it", () => {
  expect(search("good quality paner please")).toEqual(["Paneer 200 g"]);
  expect(search("blue formal shirt for men")).toEqual(["Formal shirt"]);
});

it("finds each of several products, also when one of them has a mistake", () => {
  const all = ["Onions", "Tomato ketchup", "Tomatoes"];
  expect(search("tomato onion").sort()).toEqual(all);
  expect(search("tomato onoin").sort()).toEqual(all);
});

it("puts the size that was typed first, but does not need it", () => {
  expect(search("tond milk 500ml")).toEqual([
    "Toned milk 500 ml",
    "Toned milk 1 litre",
  ]);
  expect(search("tond milk 200ml")).toEqual([
    "Toned milk 500 ml",
    "Toned milk 1 litre",
  ]);
  expect(search("500ml")).toEqual(["Toned milk 500 ml"]);
});

it("finds nothing for what nobody sells, or without a word", () => {
  for (const typed of ["petrol", "laptop", "medicine", "xyz", "", " & ", "?"]) {
    expect(search(typed)).toEqual([]);
  }
  // Not a formal shirt.
  expect(search("cake for birthday")).toEqual([]);
});

it("also looks at the other words of an item, and puts its own name first", () => {
  const items = [
    { name: "Keema", more: "Chicken" },
    { name: "Boneless chicken" },
    { name: "Fish", more: "Seafood" },
  ];
  expect(findSimilar("chiken", items)).toEqual([items[1], items[0]]);
});

it("works for other scripts", () => {
  const items = [{ name: "टमाटर" }, { name: "प्याज" }];
  expect(findSimilar("टमाटार", items)).toEqual([items[0]]);
});
