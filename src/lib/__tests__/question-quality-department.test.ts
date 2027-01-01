import { describe, expect, it } from "vitest";
import { computeQuality, qualityRowBelongsToDepartment } from "@/lib/question-quality";

describe("question quality department attribution", () => {
  it("keeps every department linked to a shared course instead of choosing the first", () => {
    const row = computeQuality(
      {
        id: 91,
        course_id: 5501,
        chapter_id: 10,
        topic_id: 20,
        question_type: "mcq",
        options: [{ is_correct: true }],
        explanation: "Explanation",
      },
      {
        courseDepartments: new Map([[5501, [6, 12]]]),
      },
    );

    expect(row.department_ids).toEqual([6, 12]);
    expect(row.department_id).toBeNull();
    expect(qualityRowBelongsToDepartment(row, 6)).toBe(true);
    expect(qualityRowBelongsToDepartment(row, 12)).toBe(true);
    expect(qualityRowBelongsToDepartment(row, 99)).toBe(false);
  });

  it("retains an explicit department while also preserving linked departments", () => {
    const row = computeQuality(
      {
        id: 92,
        department_id: 12,
        course_id: 5501,
        topic_id: 20,
        question_type: "mcq",
        options: [{ is_correct: true }],
        explanation: "Explanation",
      },
      {
        courseDepartments: new Map([[5501, [6, 12]]]),
      },
    );

    expect(row.department_id).toBe(12);
    expect(row.department_ids).toEqual([6, 12]);
    expect(qualityRowBelongsToDepartment(row, 6)).toBe(true);
    expect(qualityRowBelongsToDepartment(row, 12)).toBe(true);
  });

  it("assigns a singular department only when exactly one department is known", () => {
    const row = computeQuality(
      {
        id: 93,
        course_id: 5502,
        topic_id: 20,
        question_type: "mcq",
        options: [{ is_correct: true }],
        explanation: "Explanation",
      },
      {
        courseDepartments: new Map([[5502, [6]]]),
      },
    );

    expect(row.department_id).toBe(6);
    expect(row.department_ids).toEqual([6]);
  });
});
