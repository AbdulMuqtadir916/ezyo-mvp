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
/** What fits less well than this part of the best one is left out. */
const NEAR_BEST = 0.9;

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
  const words = long.length > 0 ? long : all;
  const fitOf = compareWith(words);
  const restOf = compareWith(all.filter((word) => !words.includes(word)));

  const similar = items
    .map((item) => ({ item, name: `${item.name} ${item.more ?? ""}` }))
    .map((one) => ({ ...one, fit: fitOf(one.name) }))
    .filter(({ fit }) => fit > 0);
  const best = Math.max(...similar.map(({ fit }) => fit));
  return similar
    .filter(({ fit }) => fit >= best * NEAR_BEST)
    .map(({ item, name, fit }) => ({
      item,
      order: [fit, restOf(name), fitOf(item.name)],
    }))
    .sort(
      ({ order: a }, { order: b }) => b[0] - a[0] || b[1] - a[1] || b[2] - a[2],
    )
    .map(({ item }) => item);
}

/** "T-shirt 500ml" has the words t, shirt, 500 and ml. */
const wordsOf = (text: string): string[] =>
  text.toLowerCase().match(/[\p{L}\p{M}]+|\p{N}+/gu) ?? [];
const isLong = (word: string) =>
  word.length >= SHORTEST && !/\p{N}/u.test(word);

/** How well a name fits these words: 1 for each that it has as typed, less for a similar one. */
function compareWith(typed: string[]): (name: string) => number {
  const fits = typed.map(compareWord);
  return (name) => {
    const parts = wordsOf(name);
    return fits.reduce((total, fitOf) => total + fitOf(parts), 0);
  };
}

function compareWord(typed: string): (parts: string[]) => number {
  if (!isLong(typed)) return (parts) => (parts.includes(typed) ? 1 : 0);

  // Many names have the same words.
  const known = new Map<string, number>();
  const fitOf = (word: string) => {
    const fit =
      known.get(word) ??
      (isLong(word) ? 1 - countWrong(typed, word) / typed.length : 0);
    known.set(word, fit);
    return fit;
  };
  return (parts) => {
    // Two words can also be typed as one: "tshirt".
    const pairs = parts
      .slice(1)
      .map((part, index) => [parts[index], part])
      .filter(([first]) => first.length < typed.length)
      .map((pair) => pair.join(""));
    return Math.max(0, ...[...parts, ...pairs].map(fitOf));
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
  const wrong = Math.min(row[word.length], Math.min(...row) + SLIP);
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
