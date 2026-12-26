import { addDays, dayInIndia, minuteInIndia } from "@/lib/dates";
import { DAYS, type Hours, type Period } from "./delivery-settings";

type OpeningHours = Partial<Hours>;

const minutes = (time: string) => {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
};

/** "21:00" becomes "9 pm" and "09:30" becomes "9:30 am". */
function inWords(time: string) {
  const [hour, minute] = time.split(":");
  const past = minute === "00" ? "" : `:${minute}`;
  return `${Number(hour) % 12 || 12}${past} ${Number(hour) < 12 ? "am" : "pm"}`;
}

function periodsOf(hours: OpeningHours, day: string): Period[] {
  // Monday comes first in DAYS, and Sunday first in JavaScript.
  const { day: name } = DAYS[(new Date(day).getUTCDay() + 6) % 7];
  return [...(hours[name] ?? [])].sort(([a], [b]) => a.localeCompare(b));
}

/** Whether a shop is open, the same way as private.is_shop_open, and until or from when. */
export function openingNow(hours: OpeningHours, now: number) {
  const today = dayInIndia(now);
  const minute = minuteInIndia(now);
  const pastMidnight = ([opens, closes]: Period) => closes < opens;

  const open =
    periodsOf(hours, addDays(today, -1)).find(
      (one) => pastMidnight(one) && minute < minutes(one[1]),
    ) ??
    periodsOf(hours, today).find(
      (one) =>
        minute >= minutes(one[0]) &&
        (pastMidnight(one) || minute < minutes(one[1])),
    );
  if (open) return { isOpen: true, text: `until ${inWords(open[1])}` };

  for (let days = 0; days <= 7; days++) {
    const day = addDays(today, days);
    const next = periodsOf(hours, day).find(
      ([opens]) => days > 0 || minutes(opens) > minute,
    );
    if (!next) continue;
    const { name } = DAYS[(new Date(day).getUTCDay() + 6) % 7];
    const when = ["", "tomorrow "][days] ?? `on ${name} `;
    return { isOpen: false, text: `opens ${when}at ${inWords(next[0])}` };
  }
  return { isOpen: false, text: "" };
}

/** "Open today 9 am to 1 pm and 5 pm to 9 pm" or "Closed today". */
export function hoursToday(hours: OpeningHours, now: number) {
  const periods = periodsOf(hours, dayInIndia(now)).map(
    ([opens, closes]) => `${inWords(opens)} to ${inWords(closes)}`,
  );
  return periods.length > 0
    ? `Open today ${periods.join(" and ")}`
    : "Closed today";
}
