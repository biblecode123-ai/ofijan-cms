import { describe, it, expect } from "vitest";
import {
  academicYearKey,
  canonicalAcademicYearLabel,
  normalizeAcademicYearInput,
  ACADEMIC_YEAR_OPTIONS,
  academicYearOptionsWithExisting,
  matchesAcademicYearFilter,
  academicYearFilterOptions,
} from "../academic-year";

describe("academicYearKey", () => {
  it("collapses E.C. variants into one key", () => {
    expect(academicYearKey("2017 E.C.")).toBe("2017");
    expect(academicYearKey("2017 EC")).toBe("2017");
    expect(academicYearKey("2017")).toBe("2017");
  });

  it("range labels group by the starting year", () => {
    expect(academicYearKey("2017/18")).toBe("2017");
    // "18/19" starts with 18 — documented edge case, still deterministic.
    expect(academicYearKey("18/19")).toBe("18");
  });

  it("case and whitespace do not split groups", () => {
    expect(academicYearKey(" 2017 e.c. ")).toBe("2017");
    expect(academicYearKey("Foundation")).toBe("foundation");
    expect(academicYearKey("FOUNDATION ")).toBe("foundation");
  });

  it("empty and null inputs are unclassified", () => {
    expect(academicYearKey(null)).toBeNull();
    expect(academicYearKey(undefined)).toBeNull();
    expect(academicYearKey("")).toBeNull();
    expect(academicYearKey("   ")).toBeNull();
  });
});

describe("canonicalAcademicYearLabel", () => {
  it("prefers the most complete variant", () => {
    expect(canonicalAcademicYearLabel(["2017", "2017 E.C."], "2017")).toBe("2017 E.C.");
    expect(canonicalAcademicYearLabel(["2017/18", "2017"], "2017/18")).toBe("2017/18");
  });

  it("falls back to first-seen and handles singletons", () => {
    expect(canonicalAcademicYearLabel([], "2017")).toBe("2017");
    expect(canonicalAcademicYearLabel(["2016 E.C."], "2016 E.C.")).toBe("2016 E.C.");
    // Ties keep the longest first occurrence, not the last.
    expect(canonicalAcademicYearLabel(["2017 AB", "2017 CD"], "2017 AB")).toBe("2017 AB");
  });
});

describe("normalizeAcademicYearInput", () => {
  it("canonicalizes every E.C. spelling to one display form", () => {
    expect(normalizeAcademicYearInput("2017 e.c.")).toBe("2017 E.C.");
    expect(normalizeAcademicYearInput("2017 ec")).toBe("2017 E.C.");
    expect(normalizeAcademicYearInput("2017EC")).toBe("2017 E.C.");
    expect(normalizeAcademicYearInput("2017 E.C")).toBe("2017 E.C.");
    expect(normalizeAcademicYearInput("2017 Ec")).toBe("2017 E.C.");
  });

  it("leaves non-E.C. labels and text labels alone", () => {
    expect(normalizeAcademicYearInput("2017/18")).toBe("2017/18");
    expect(normalizeAcademicYearInput("Foundation")).toBe("Foundation");
    expect(normalizeAcademicYearInput("2015")).toBe("2015");
  });

  it("returns empty for whitespace-only input", () => {
    expect(normalizeAcademicYearInput("   ")).toBe("");
  });
});

describe("ACADEMIC_YEAR_OPTIONS", () => {
  it("is a newest-first canonical list", () => {
    expect(ACADEMIC_YEAR_OPTIONS[0]).toBe("2018 E.C.");
    expect(ACADEMIC_YEAR_OPTIONS[ACADEMIC_YEAR_OPTIONS.length - 1]).toBe("2011 E.C.");
    expect(new Set(ACADEMIC_YEAR_OPTIONS).size).toBe(ACADEMIC_YEAR_OPTIONS.length);
  });
});

describe("academicYearOptionsWithExisting", () => {
  it("returns the base list when nothing exists yet", () => {
    expect(academicYearOptionsWithExisting([])).toEqual(ACADEMIC_YEAR_OPTIONS);
    expect(academicYearOptionsWithExisting([null, undefined, ""])).toEqual(ACADEMIC_YEAR_OPTIONS);
  });

  it("does not duplicate base years regardless of spelling", () => {
    const opts = academicYearOptionsWithExisting(["2017 ec", "2017 E.C.", "2018 E.C."]);
    expect(opts.filter((o) => o === "2017 E.C.").length).toBe(1);
    expect(opts.filter((o) => /2018/i.test(o)).length).toBe(1);
  });

  it("appends out-of-range numeric years after the base, newest first", () => {
    const opts = academicYearOptionsWithExisting(["2009", "2015/16", "2010 E.C."]);
    expect(opts).toContain("2009");
    expect(opts).toContain("2015/16");
    expect(opts).toContain("2010 E.C.");
    const tail = opts.slice(ACADEMIC_YEAR_OPTIONS.length);
    expect(tail).toEqual(["2015/16", "2010 E.C.", "2009"]);
  });

  it("appends text labels alphabetically at the end", () => {
    const opts = academicYearOptionsWithExisting(["Foundation", "foundation", "Bridge"]);
    const tail = opts.slice(ACADEMIC_YEAR_OPTIONS.length);
    expect(tail).toEqual(["Bridge", "Foundation"]);
  });

  it("normalizes existing values before matching/adding", () => {
    const opts = academicYearOptionsWithExisting(["2013 e.c."]);
    expect(opts).toContain("2013 E.C.");
    expect(opts.filter((o) => /2013/i.test(o)).length).toBe(1);
  });
});

describe("matchesAcademicYearFilter", () => {
  it("empty filter matches everything", () => {
    expect(matchesAcademicYearFilter("2017 E.C.", "")).toBe(true);
    expect(matchesAcademicYearFilter(null, "")).toBe(true);
  });

  it("__none__ matches only unassigned exams", () => {
    expect(matchesAcademicYearFilter(null, "__none__")).toBe(true);
    expect(matchesAcademicYearFilter(undefined, "__none__")).toBe(true);
    expect(matchesAcademicYearFilter("   ", "__none__")).toBe(true);
    expect(matchesAcademicYearFilter("2017 E.C.", "__none__")).toBe(false);
  });

  it("groups variant spellings under one filter value", () => {
    expect(matchesAcademicYearFilter("2017 ec", "2017 E.C.")).toBe(true);
    expect(matchesAcademicYearFilter("2017/18", "2017 E.C.")).toBe(true);
    expect(matchesAcademicYearFilter("2017 E.C.", "2017 E.C.")).toBe(true);
    expect(matchesAcademicYearFilter("2016 E.C.", "2017 E.C.")).toBe(false);
    expect(matchesAcademicYearFilter(null, "2017 E.C.")).toBe(false);
  });

  it("text labels match case-insensitively", () => {
    expect(matchesAcademicYearFilter("FOUNDATION", "foundation")).toBe(true);
  });
});

describe("academicYearFilterOptions", () => {
  it("counts unassigned exams under 'No year set'", () => {
    const opts = academicYearFilterOptions([null, "", "2012", undefined]);
    expect(opts[0]).toEqual({ value: "__none__", label: "No year set (3)", count: 3 });
  });

  it("omits the count suffix when nothing is unassigned", () => {
    const opts = academicYearFilterOptions(["2012"]);
    expect(opts[0]).toEqual({ value: "__none__", label: "No year set", count: 0 });
  });

  it("shows per-year counts next to labels", () => {
    const opts = academicYearFilterOptions(["2012", "2012", "2013"]);
    expect(opts.find((o) => o.value === "2012 E.C.")).toEqual({
      value: "2012 E.C.", label: "2012 E.C. (2)", count: 2,
    });
    expect(opts.find((o) => o.value === "2013 E.C.")?.label).toBe("2013 E.C. (1)");
  });

  it("groups variant spellings into one count", () => {
    const opts = academicYearFilterOptions(["2012", "2012 ec", "2012 E.C."]);
    const option = opts.find((o) => o.value === "2012 E.C.");
    expect(option?.count).toBe(3);
    expect(option?.label).toBe("2012 E.C. (3)");
    // The bare variant must not appear as a second option.
    expect(opts.filter((o) => o.label.includes("2012")).length).toBe(1);
  });

  it("omits the count suffix for empty years", () => {
    const opts = academicYearFilterOptions(["2012"]);
    expect(opts.find((o) => o.value === "2018 E.C.")?.label).toBe("2018 E.C.");
    expect(opts.find((o) => o.value === "2018 E.C.")?.count).toBe(0);
  });

  it("keeps years ordered newest-first even with counts", () => {
    const opts = academicYearFilterOptions(["2009", "2015"]);
    const values = opts.map((o) => o.value);
    expect(values.indexOf("2015 E.C.")).toBeLessThan(values.indexOf("2009"));
    expect(opts.find((o) => o.value === "2009")?.label).toBe("2009 (1)");
  });
});
