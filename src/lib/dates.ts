const date = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  // A day without a time is midnight in UTC for JavaScript.
  timeZone: "UTC",
});

/** A day without a time: "2026-12-31" becomes "31 Dec 2026". */
export const formatDate = (day: string) => date.format(new Date(day));
