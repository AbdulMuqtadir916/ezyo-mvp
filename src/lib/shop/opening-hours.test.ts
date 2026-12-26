import { describe, expect, it } from "vitest";
import { hoursToday, openingNow } from "./opening-hours";

const usual: Parameters<typeof openingNow>[0] = {
  mon: [["09:00", "21:00"]],
  // Typed in any order.
  tue: [
    ["17:00", "21:30"],
    ["09:30", "13:00"],
  ],
  // Open until 1 am on Thursday, when it is closed otherwise.
  wed: [["18:00", "01:00"]],
  sat: [["00:00", "12:00"]],
};
/** Monday is 21 December 2026. The times are in India. */
const at = (day: number, time: string) =>
  Date.parse(`2026-12-${day}T${time}:00+05:30`);

describe("openingNow", () => {
  it.each([
    ["Monday before", 21, "08:59", false, "opens at 9 am"],
    ["Monday from the first minute", 21, "09:00", true, "until 9 pm"],
    ["Monday to the last minute", 21, "20:59", true, "until 9 pm"],
    ["Monday after", 21, "21:00", false, "opens tomorrow at 9:30 am"],
    ["Tuesday in the break", 22, "13:00", false, "opens at 5 pm"],
    ["Wednesday in the evening", 23, "23:30", true, "until 1 am"],
    ["and after midnight", 24, "00:30", true, "until 1 am"],
    ["not after that", 24, "01:00", false, "opens on Saturday at 12 am"],
    ["Saturday at noon", 26, "12:00", false, "opens on Monday at 9 am"],
  ])("knows it on %s", (_, day, time, isOpen, text) => {
    expect(openingNow(usual, at(day, time))).toEqual({ isOpen, text });
  });

  it("finds the same day next week", () => {
    expect(openingNow({ mon: [["09:00", "10:00"]] }, at(21, "11:00"))).toEqual({
      isOpen: false,
      text: "opens on Monday at 9 am",
    });
  });

  it("has nothing to say about a shop without opening hours", () => {
    expect(openingNow({}, at(21, "11:00"))).toEqual({
      isOpen: false,
      text: "",
    });
  });
});

it("says the opening hours of today", () => {
  expect(hoursToday(usual, at(21, "23:00"))).toBe("Open today 9 am to 9 pm");
  expect(hoursToday(usual, at(22, "00:10"))).toBe(
    "Open today 9:30 am to 1 pm and 5 pm to 9:30 pm",
  );
  expect(hoursToday(usual, at(24, "10:00"))).toBe("Closed today");
});
