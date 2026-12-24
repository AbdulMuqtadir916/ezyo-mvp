import { expect, it } from "vitest";
import { addDays, dayInIndia, daysBetween, formatDate } from "./dates";

it("writes a day in words", () => {
  expect(formatDate("2026-12-31")).toBe("31 Dec 2026");
  expect(formatDate("2027-01-01")).toBe("1 Jan 2027");
});

it("knows which day it is in India", () => {
  expect(dayInIndia(Date.parse("2026-12-31T18:29:59Z"))).toBe("2026-12-31");
  expect(dayInIndia(Date.parse("2026-12-31T18:30:00Z"))).toBe("2027-01-01");
});

it("counts days across months and years", () => {
  expect(daysBetween("2026-12-28", "2027-01-02")).toBe(5);
  expect(daysBetween("2027-01-02", "2026-12-28")).toBe(-5);
  expect(daysBetween("2028-02-28", "2028-03-01")).toBe(2);
  expect(addDays("2026-12-31", 3)).toBe("2027-01-03");
  expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
});
