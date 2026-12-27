/**
 * Finds what is similar to something typed, for a search where nothing fits as typed. It adds
 * up what has to change in every typed word to make it a word of the name. So it takes any
 * mistake, and needs no list of known ones.
 */

/** Another letter, one that is missing or too much, or two that are swapped. */
const MISTAKE = 1;
/** What people write in more than one way: a vowel or an h, a double letter, letters that
 * sound alike. Also a word that is not typed to its end. */
const SLIP = 0.5;

/** The part of a word that may be wrong. A longer word stays clear with more mistakes. */
const MOST_WRONG = 1 / 4;
/** In shorter words, and in numbers, a mistake makes something else. */
const SHORTEST = 3;
/** For one typed word, only the names count that fit nearly as well as the best one. */
const SAME_WORD = 0.9;
/** Of all typed words, a name needs this part of what the best one has. A word with a mistake
 * then still counts beside one without: "tomato onoin". */
const NEAR_BEST = 0.8;

/** Every two letters that sound alike: "ck", "sz". */
const SOUND_ALIKE = new Set(
  ["aeiouy", "bp", "ckq", "csz", "dt", "fpv", "gjz", "mn", "vw"].flatMap(
    (letters) => [...letters].flatMap((a) => [...letters].map((b) => a + b)),
  ),
);

type Named = {
  name: string;
  /** Other words it can be found with, like its brand. */
  more?: string;
};

/** The most similar first. Of equal ones, those with the words in their own name. */
export function findSimilar<T extends Named>(typed: string, items: T[]): T[] {
  const all = wordsOf(typed);
  const long = all.filter(isLong);
  // A number or a unit makes nothing similar, unless that is all: "500ml".
  const words = (long.length > 0 ? long : all).map(compareWith);
  const rest = all.filter((word) => long.length > 0 && !isLong(word));

  const names = items.map(({ name, more = "" }) => wordsOf(`${name} ${more}`));
  const sums = items.map(() => 0);
  for (const fitOf of words) {
    const fits = names.map(fitOf);
    const enough = highest(fits) * SAME_WORD;
    fits.forEach((fit, index) => {
      if (fit >= enough) sums[index] += fit;
    });
  }

  const needed = highest(sums) * NEAR_BEST;
  return items
    .map((item, index) => ({ item, sum: sums[index], name: names[index] }))
    .filter(({ sum }) => sum > 0 && sum >= needed)
    .map(({ item, sum, name }) => {
      const sizes = rest.filter((word) => name.includes(word)).length;
      const own = wordsOf(item.name);
      return {
        item,
        order: [sum, sizes, add(words.map((fitOf) => fitOf(own)))],
      };
    })
    .sort(
      ({ order: a }, { order: b }) => b[0] - a[0] || b[1] - a[1] || b[2] - a[2],
    )
    .map(({ item }) => item);
}

const add = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);
const highest = (numbers: number[]) =>
  numbers.reduce((a, b) => Math.max(a, b), 0);

/** "T-shirt 500ml" has the words t, shirt, 500 and ml. */
const wordsOf = (text: string): string[] =>
  text.toLowerCase().match(/[\p{L}\p{M}]+|\p{N}+/gu) ?? [];
const isLong = (word: string) =>
  word.length >= SHORTEST && !/\p{N}/u.test(word);

/** How well a typed word fits the words of a name: 1 as typed, less for a similar one, or 0. */
function compareWith(typed: string): (name: string[]) => number {
  if (!isLong(typed)) return (name) => (name.includes(typed) ? 1 : 0);

  // Many names have the same words.
  const known = new Map<string, number>();
  const fitOf = (word: string) => {
    const fit =
      known.get(word) ??
      (isLong(word) ? 1 - countWrong(typed, word) / typed.length : 0);
    known.set(word, fit);
    return fit;
  };
  return (name) => {
    // Two words can also be typed as one: "tshirt".
    const pairs = name
      .slice(1)
      .map((word, index) => [name[index], word])
      .filter(([first]) => first.length < typed.length)
      .map((pair) => pair.join(""));
    return highest([...name, ...pairs].map(fitOf));
  };
}

/** What has to change in the typed word to make it this one. Infinity when that is too much. */
function countWrong(typed: string, word: string): number {
  const most = Math.min(typed.length, word.length) * MOST_WRONG;
  const missing = [...word].map((_, index) => oneLetter(word, index));

  // row[end]: what it takes to make the first letters of the word, up to there, of the
  // letters typed so far.
  let beforeLast: number[] = [];
  let last: number[] = [];
  let row = [0];
  missing.forEach((cost, end) => row.push(row[end] + cost));

  for (let index = 0; index < typed.length; index += 1) {
    const letter = typed[index];
    const tooMuch = oneLetter(typed, index);
    [beforeLast, last, row] = [last, row, [row[0] + tooMuch]];
    let least = row[0];
    for (let end = 0; end < word.length; end += 1) {
      const other = word[end];
      const isSwapped = letter === word[end - 1] && other === typed[index - 1];
      const wrong = Math.min(
        last[end] + anotherLetter(letter, other),
        last[end + 1] + tooMuch,
        row[end] + missing[end],
        isSwapped ? beforeLast[end - 1] + MISTAKE : Infinity,
      );
      row.push(wrong);
      least = Math.min(least, wrong);
    }
    if (least > most) return Infinity;
  }
  // Not typed to its end yet. Three letters are the start of too many words: "for".
  const unfinished =
    typed.length > SHORTEST ? Math.min(...row) + SLIP : Infinity;
  const wrong = Math.min(row[word.length], unfinished);
  return wrong <= most ? wrong : Infinity;
}

/** A letter that is missing, or too much. For the search, "onions" is the same as "onion". */
function oneLetter(word: string, index: number): number {
  const letter = word[index];
  if (letter === "s" && index === word.length - 1) return 0;
  const isSlip = "aeiouyh".includes(letter) || letter === word[index - 1];
  return isSlip ? SLIP : MISTAKE;
}

function anotherLetter(letter: string, other: string): number {
  if (letter === other) return 0;
  return SOUND_ALIKE.has(letter + other) ? SLIP : MISTAKE;
}
