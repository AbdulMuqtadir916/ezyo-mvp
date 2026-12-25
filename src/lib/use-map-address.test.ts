import { describe, expect, it } from "vitest";
import { keepTyped } from "./use-map-address";

describe("keepTyped", () => {
  it("fills in an empty field", () => {
    expect(keepTyped("", "", "Road No 12")).toBe("Road No 12");
    expect(keepTyped("  ", "", "Road No 12")).toBe("Road No 12");
  });

  it("follows the pin to another street", () => {
    expect(keepTyped("Road No 12", "Road No 12", "Road No 3")).toBe(
      "Road No 3",
    );
  });

  it("takes the old street away while the new one is not known", () => {
    expect(keepTyped("Road No 12", "Road No 12", "")).toBe("");
  });

  it("keeps what was typed or changed by hand", () => {
    expect(keepTyped("Lane 4", "", "Road No 3")).toBe("Lane 4");
    expect(keepTyped("Road No 12, gate 2", "Road No 12", "")).toBe(
      "Road No 12, gate 2",
    );
  });
});
