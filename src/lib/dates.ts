const DAY_MS = 24 * 60 * 60 * 1000;
// The whole of India has one time, and it has no summer time.
const INDIA_MS = 5.5 * 60 * 60 * 1000;

const date = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  // A day without a time is midnight in UTC for JavaScript.
  timeZone: "UTC",
});

/** A day without a time: "2026-12-31" becomes "31 Dec 2026". */
export const formatDate = (day: string) => date.format(new Date(day));

/** Which day it is in India at this time, such as "2026-12-31". */
export const dayInIndia = (time: number) =>
  new Date(time + INDIA_MS).toISOString().slice(0, 10);

/** How many minutes of the day have passed in India at this time. */
export const minuteInIndia = (time: number) =>
  Math.floor(((time + INDIA_MS) % DAY_MS) / 60_000);

/** How many days there are from one day to another. Negative when that one is over. */
export const daysBetween = (from: string, to: string) =>
  (Date.parse(to) - Date.parse(from)) / DAY_MS;

export const addDays = (day: string, days: number) =>
  new Date(Date.parse(day) + days * DAY_MS).toISOString().slice(0, 10);
