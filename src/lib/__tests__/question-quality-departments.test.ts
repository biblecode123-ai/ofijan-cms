import { describe, expect, it } from "vitest";
import { computeQuality, questionBelongsToDepartment } from "@/lib/question-quality";

describe("question quality department membership", () => {
  const lookup = {
    courses: new Map([[100, "Shared course"]]),
    chapters: new Map(),
    topics: new Map(),
    courseDepartments: new Map([[100, [12, 24]]]),
  };

  it("retains every department when a course is shared instead of selecting the first", () => {
    const row = computeQuality({
      id: 1,
      question_text: "A shared-course question",
      course_id: 100,
      question_type: "mcq",
      answer: "A",
      explanation: "An explanation.",
    }, lookup);

    expect(row.department_id).toBeNull();
    expect(row.department_ids).toEqual([12, 24]);
    expect(questionBelongsToDepartment(row, 12)).toBe(true);
    expect(questionBelongsToDepartment(row, 24)).toBe(true);
    expect(questionBelongsToDepartment(row, 99)).toBe(false);
  });

  it("preserves an explicit department while retaining shared-course membership", () => {
    const row = computeQuality({
      id: 2,
      question_text: "An explicitly assigned question",
      department_id: 31,
      course_id: 100,
      question_type: "mcq",
      answer: "A",
      explanation: "An explanation.",
    }, lookup);

    expect(row.department_id).toBe(31);
    expect(row.department_ids).toEqual([12, 24, 31]);
    expect(questionBelongsToDepartment(row, 31)).toBe(true);
    expect(questionBelongsToDepartment(row, 12)).toBe(true);
  });
});
