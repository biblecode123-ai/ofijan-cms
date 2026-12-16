import { describe, expect, it } from "vitest";
import { formatAddis, fromAddisInputValue, quizWindowState, toAddisInputValue } from "./addis-time";

describe("Addis Ababa quiz times", () => {
  it("shows a stored UTC time as Addis wall-clock time", () => {
    expect(toAddisInputValue("2026-12-16T06:00:00.000000Z")).toBe("2026-12-16T09:00");
    expect(toAddisInputValue("2026-12-31T22:30:00Z")).toBe("2027-01-01T01:30");
    expect(toAddisInputValue(null)).toBe("");
    expect(toAddisInputValue("not a date")).toBe("");
  });

  it("saves what the admin typed as Addis time, not UTC", () => {
    // Sent as UTC: the backend keeps a string's clock time and drops its offset.
    expect(fromAddisInputValue("2026-12-16T09:00")).toBe("2026-12-16T06:00:00.000Z");
    expect(fromAddisInputValue("2026-12-17T01:30")).toBe("2026-12-16T22:30:00.000Z");
    expect(fromAddisInputValue("")).toBeNull();
    expect(fromAddisInputValue("16/12/2026")).toBeNull();
  });

  it("round-trips without the 3-hour shift", () => {
    const stored = fromAddisInputValue("2026-12-20T18:45") as string;
    expect(toAddisInputValue(stored)).toBe("2026-12-20T18:45");
  });

  it("formats in Addis time", () => {
    expect(formatAddis("2026-12-16T06:00:00Z")).toContain("9:00");
    expect(formatAddis(null)).toBe("-");
  });

  it("works out where a quiz stands", () => {
    const now = Date.parse("2026-12-16T12:00:00Z");
    expect(quizWindowState({ is_active: false }, now)).toBe("hidden");
    expect(quizWindowState({ is_active: true }, now)).toBe("always");
    expect(quizWindowState({ is_active: true, active_from: "2026-12-17T00:00:00Z" }, now)).toBe("scheduled");
    expect(quizWindowState({ is_active: true, active_until: "2026-12-16T11:00:00Z" }, now)).toBe("closed");
    expect(quizWindowState({ is_active: 1, active_from: "2026-12-16T00:00:00Z", active_until: "2026-12-17T00:00:00Z" }, now)).toBe("open");
  });
});
