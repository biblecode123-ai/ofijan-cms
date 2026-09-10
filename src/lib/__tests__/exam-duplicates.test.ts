import { describe, it, expect } from "vitest";
import {
  normalizeExamTitle,
  titleSimilarity,
  normalizedTitleSimilarity,
  pickKeepExam,
  findDuplicateGroups,
  countRemovableExams,
} from "../exam-duplicates";
import type { Exam } from "../api";

// Small factory so tests stay readable.
const exam = (overrides: Partial<Exam> & { id: number }): Exam => ({
  exam_title: "",
  category_id: 1,
  creator_id: 1,
  is_active: true,
  total_time: 60,
  created_at: "2024-01-01",
  ...overrides,
});

describe("normalizeExamTitle", () => {
  it("collapses case, punctuation and whitespace", () => {
    expect(normalizeExamTitle("2017 COC Exam for BSc midwifery ")).toBe(
      normalizeExamTitle("2017 COC Exam for BSc Midwifery")
    );
  });

  it("strips the word 'exam' but keeps distinguishing words and years", () => {
    // Years and words like "exit"/"model" identify DIFFERENT papers, so they
    // must survive normalization — only true filler is dropped.
    expect(normalizeExamTitle("Biology Exit Exam 2018")).toBe("2018 biology exit");
    expect(normalizeExamTitle("Model Exam 1")).toBe("1 model");
    expect(normalizeExamTitle("Model Exam 2")).not.toBe(normalizeExamTitle("Model Exam 1"));
  });

  it("unifies roman numerals with digits", () => {
    expect(normalizeExamTitle("Model Exam II")).toBe(normalizeExamTitle("Model Exam 2"));
  });

  it("unifies ordinal suffixes", () => {
    expect(normalizeExamTitle("1st Round")).toBe(normalizeExamTitle("Round 1"));
  });

  it("strips accents", () => {
    expect(normalizeExamTitle("Afaan Oromó")).toBe(normalizeExamTitle("Afaan Oromo"));
  });

  it("handles null/empty titles", () => {
    expect(normalizeExamTitle("")).toBe("");
    expect(normalizeExamTitle(null as unknown as string)).toBe("");
  });

  it("gives real corpus duplicates the same key", () => {
    // Real pairs from all_exams.md
    expect(normalizeExamTitle("History Remedial Exam")).toBe(
      normalizeExamTitle("History Remedial Exam")
    );
    expect(normalizeExamTitle("Computer Science Exit Exam ")).toBe(
      normalizeExamTitle("Computer Science Exit Exam")
    );
  });
});

describe("titleSimilarity", () => {
  it("returns 1 for identical normalized titles", () => {
    expect(titleSimilarity("Biology Exit Exam", "biology exit exam")).toBe(1);
  });

  it("scores different years below 1 — they are different papers", () => {
    expect(titleSimilarity("Biology Exit Exam 2016", "Biology Exit Exam 2017")).toBeLessThan(1);
  });

  it("normalizedTitleSimilarity agrees with titleSimilarity on precomputed keys", () => {
    const a = normalizeExamTitle("History Remedial Exam");
    const b = normalizeExamTitle("History Remedial Exam");
    expect(normalizedTitleSimilarity(a, b)).toBe(1);
    expect(normalizedTitleSimilarity(a, normalizeExamTitle("Physics Remedial Exam"))).toBeLessThan(1);
  });

  it("normalizedTitleSimilarity returns 0 for empty keys", () => {
    expect(normalizedTitleSimilarity("", "biology")).toBe(0);
  });

  it("returns 0 for disjoint titles", () => {
    expect(titleSimilarity("Physics Paper", "Chemistry Lab")).toBe(0);
  });

  it("scores partial overlap between 0 and 1", () => {
    const s = titleSimilarity("Computer Science Exit Exam", "Computer Science Model Exam");
    expect(s).toBeGreaterThan(0);
    expect(s).toBeLessThan(1);
  });

  it("handles empty inputs without crashing", () => {
    expect(titleSimilarity("", "Biology")).toBe(0);
    expect(titleSimilarity("", "")).toBe(0);
  });
});

describe("pickKeepExam", () => {
  it("prefers active over inactive", () => {
    const inactive = exam({ id: 1, exam_title: "A", is_active: false });
    const active = exam({ id: 2, exam_title: "A", is_active: true });
    expect(pickKeepExam([inactive, active])).toBe(active);
  });

  it("prefers more questions when both active", () => {
    const few = exam({ id: 1, exam_title: "A", total_questions: 3 });
    const many = exam({ id: 2, exam_title: "A", total_questions: 50 });
    expect(pickKeepExam([few, many])).toBe(many);
  });

  it("prefers the older (smaller) id as a tiebreak", () => {
    const newer = exam({ id: 200, exam_title: "A" });
    const older = exam({ id: 100, exam_title: "A" });
    expect(pickKeepExam([newer, older])).toBe(older);
  });

  it("falls back to exam_questions length when no count field", () => {
    const noList = exam({ id: 1, exam_title: "A" });
    const withList = exam({
      id: 2,
      exam_title: "A",
      exam_questions: [{ id: 1, question_id: 1, order_number: 1, points: 1 }],
    });
    expect(pickKeepExam([noList, withList])).toBe(withList);
  });
});

describe("findDuplicateGroups", () => {
  it("finds exact duplicates and ignores unique exams", () => {
    const exams = [
      exam({ id: 1, exam_title: "History Remedial Exam" }),
      exam({ id: 2, exam_title: "History Remedial Exam", is_active: false }),
      exam({ id: 3, exam_title: "Chemistry Final" }),
    ];
    const groups = findDuplicateGroups(exams);
    expect(groups).toHaveLength(1);
    expect(groups[0].exact).toBe(true);
    expect(groups[0].exams.map((e) => e.id).sort()).toEqual([1, 2]);
  });

  it("groups three copies of the same exam together", () => {
    const exams = [
      exam({ id: 1, exam_title: "Model exam 1234" }),
      exam({ id: 2, exam_title: "Model exam 1234" }),
      exam({ id: 3, exam_title: "Model exam 1234" }),
    ];
    const groups = findDuplicateGroups(exams);
    expect(groups).toHaveLength(1);
    expect(groups[0].exams).toHaveLength(3);
  });

  it("flags near-identical titles as non-exact duplicates", () => {
    // A 3-word title plus one appended token scores 2*3/(3+4) ≈ 0.857, above
    // the 0.85 default threshold — e.g. a re-created copy with a suffix.
    const exams = [
      exam({ id: 1, exam_title: "Computer Science Exit Exam" }),
      exam({ id: 2, exam_title: "Computer Science Exit Exam Draft" }),
    ];
    const groups = findDuplicateGroups(exams);
    expect(groups).toHaveLength(1);
    expect(groups[0].exact).toBe(false);
  });

  it("keeps distinct exams ungrouped", () => {
    const exams = [
      exam({ id: 1, exam_title: "Biology Exit Exam" }),
      exam({ id: 2, exam_title: "Economics Exit Exam" }),
      exam({ id: 3, exam_title: "Awash Bank Exam" }),
    ];
    expect(findDuplicateGroups(exams)).toHaveLength(0);
  });

  it("skips exams with empty titles", () => {
    const exams = [exam({ id: 1, exam_title: "" }), exam({ id: 2, exam_title: "" })];
    expect(findDuplicateGroups(exams)).toHaveLength(0);
  });

  it("sorts each group so the recommended keep is first", () => {
    const dup = exam({ id: 5, exam_title: "History Remedial Exam", is_active: false });
    const keep = exam({ id: 2, exam_title: "History Remedial Exam", is_active: true });
    const groups = findDuplicateGroups([dup, keep]);
    expect(groups[0].exams[0].id).toBe(2);
  });

  it("respects a stricter similarity threshold", () => {
    const exams = [
      exam({ id: 1, exam_title: "Computer Science Exit Exam" }),
      exam({ id: 2, exam_title: "Computer Science Exit Exam Draft" }),
    ];
    // 0.857 similarity is below a 0.9 threshold — only exact matches count.
    expect(findDuplicateGroups(exams, 0.9)).toHaveLength(0);
  });
});

describe("countRemovableExams", () => {
  it("counts one removable per extra copy", () => {
    const groups = [
      { key: "a", exact: true, exams: [exam({ id: 1 }), exam({ id: 2 }), exam({ id: 3 })] },
      { key: "b", exact: false, exams: [exam({ id: 4 }), exam({ id: 5 })] },
    ];
    expect(countRemovableExams(groups)).toBe(3);
  });

  it("returns 0 with no groups", () => {
    expect(countRemovableExams([])).toBe(0);
  });
});
