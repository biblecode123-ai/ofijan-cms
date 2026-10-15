import { describe, it, expect } from "vitest";
import { buildQuestionStatsByExam } from "../exam-department-stats";

describe("buildQuestionStatsByExam — exam relation shapes", () => {
  it("groups by exam_id when the column is present", () => {
    const stats = buildQuestionStatsByExam([
      { id: 1, exam_id: 10, explanation: "yes" },
      { id: 2, exam_id: 10 },
      { id: 3, exam_id: 20 },
    ]);
    expect(stats[10].total).toBe(2);
    expect(stats[10].withExplanation).toBe(1);
    expect(stats[20].total).toBe(1);
  });

  it("groups via the eager-loaded exam object (hasOneThrough shape)", () => {
    const stats = buildQuestionStatsByExam([
      { id: 1, exam: { id: 10, exam_title: "A" }, explanation: "yes" },
      { id: 2, exam: { id: 10, exam_title: "A" } },
    ]);
    expect(stats[10].total).toBe(2);
    expect(stats[10].withExplanation).toBe(1);
    expect(stats[10].withoutExplanation).toBe(1);
  });

  it("groups via the exam relation array (hasMany pivot shape)", () => {
    const stats = buildQuestionStatsByExam([
      { id: 1, exam: [{ id: 30 }], explanation: "yes" },
    ]);
    expect(stats[30].total).toBe(1);
  });

  it("skips questions with no resolvable exam link", () => {
    const stats = buildQuestionStatsByExam([
      { id: 1 },
      { id: 2, exam: null },
      { id: 3, exam: [] },
    ]);
    expect(Object.keys(stats)).toHaveLength(0);
  });
});
