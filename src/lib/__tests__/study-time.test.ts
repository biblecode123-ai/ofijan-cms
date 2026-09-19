import { describe, it, expect } from "vitest";
import { fmtDuration } from "../study-time";

describe("fmtDuration", () => {
  it.each([
    [0, "0s"],
    [-5, "0s"],
    [NaN, "0s"],
    [null as any, "0s"],
    [undefined as any, "0s"],
    [1, "1s"],
    [59, "59s"],
    [60, "1m 0s"],
    [90, "1m 30s"],
    [3599, "59m 59s"],
    [3600, "1h 0m"],
    [3661, "1h 1m"],
    [7200, "2h 0m"],
    [86400, "24h 0m"],
  ])("fmtDuration(%j) === %s", (input, expected) => {
    expect(fmtDuration(input)).toBe(expected);
  });
});
