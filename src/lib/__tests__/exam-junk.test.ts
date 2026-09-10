import { describe, it, expect } from "vitest";
import { findJunkReasons, isJunkExam, isGibberishToken } from "../exam-duplicates";
import type { Exam } from "../api";

const exam = (overrides: Partial<Exam> & { id: number }): Exam => ({
  exam_title: "",
  category_id: 1,
  creator_id: 1,
  is_active: true,
  total_time: 60,
  created_at: "2024-01-01",
  ...overrides,
});

describe("isGibberishToken", () => {
  it("flags keyboard mash", () => {
    expect(isGibberishToken("dfggdfg")).toBe(true);
    expect(isGibberishToken("hihidx")).toBe(true);
    expect(isGibberishToken("asdfg")).toBe(true);
  });

  it("never flags real words or acronyms", () => {
    expect(isGibberishToken("biology")).toBe(false);
    expect(isGibberishToken("mathematics")).toBe(false);
    expect(isGibberishToken("COC")).toBe(false);
    expect(isGibberishToken("EUEE")).toBe(false);
    expect(isGibberishToken("midwifery")).toBe(false);
  });

  it("ignores short tokens", () => {
    expect(isGibberishToken("xyz")).toBe(false);
  });
});

describe("findJunkReasons", () => {
  it("flags placeholder titles", () => {
    expect(findJunkReasons(exam({ id: 1, exam_title: "N/A" }))).toContain("Placeholder title");
    expect(findJunkReasons(exam({ id: 2, exam_title: "n/a" }))).toContain("Placeholder title");
    expect(findJunkReasons(exam({ id: 3, exam_title: "test" }))).toContain("Placeholder title");
    expect(findJunkReasons(exam({ id: 4, exam_title: "Test Exam" }))).toContain("Placeholder title");
    expect(findJunkReasons(exam({ id: 5, exam_title: "UNTITLED" }))).toContain("Placeholder title");
  });

  it("flags gibberish titles from the real corpus", () => {
    expect(findJunkReasons(exam({ id: 6, exam_title: "dfggdfg" }))).toContain("Gibberish title");
    expect(findJunkReasons(exam({ id: 7, exam_title: "hihidx" }))).toContain("Gibberish title");
  });

  it("flags 1-minute exams regardless of title", () => {
    expect(findJunkReasons(exam({ id: 8, exam_title: "Biology", total_time: 1 }))).toContain(
      "1-minute duration"
    );
    expect(findJunkReasons(exam({ id: 9, exam_title: "Biology", total_time: 0 }))).toContain(
      "1-minute duration"
    );
    // 2+ minutes is fine.
    expect(findJunkReasons(exam({ id: 10, exam_title: "Biology", total_time: 2 }))).toEqual([]);
  });

  it("passes real exams through untouched", () => {
    expect(isJunkExam(exam({ id: 11, exam_title: "2017 COC Exam for BSc midwifery" }))).toBe(false);
    expect(isJunkExam(exam({ id: 12, exam_title: "Computer Science Exit Exam" }))).toBe(false);
    expect(isJunkExam(exam({ id: 13, exam_title: "Model exam 1234" }))).toBe(false);
  });

  it("flags multiple reasons together", () => {
    expect(findJunkReasons(exam({ id: 14, exam_title: "test", total_time: 1 }))).toHaveLength(2);
  });
});
