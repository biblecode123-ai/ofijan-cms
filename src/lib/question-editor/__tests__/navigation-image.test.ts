import { describe, it, expect } from "vitest";
import { areaFromPath, editorRole, examQuestionsPath } from "../navigation";
import { resolveQuestionImageUrl } from "../image";

describe("navigation", () => {
  it("finds the CMS area from the path", () => {
    expect(areaFromPath("/teacher/exams/4/questions/create")).toBe("/teacher");
    expect(areaFromPath("/encoder/questions")).toBe("/encoder");
    expect(areaFromPath("/admin/exams/4/questions/9/edit")).toBe("/admin");
    expect(areaFromPath(null)).toBe("/admin");
  });

  it("links back to the exam's questions in the same area", () => {
    expect(examQuestionsPath("/teacher", 4)).toBe("/teacher/exams/4/questions");
    expect(examQuestionsPath("/admin", 4)).toBe("/admin/exams/4/questions");
    expect(examQuestionsPath("/encoder", 4)).toBe("/encoder/questions");
  });

  it("picks the save route from the area and the account's role", () => {
    expect(editorRole("/admin", "teacher")).toBe("admin");
    expect(editorRole("/teacher", "admin")).toBe("admin");
    expect(editorRole("/encoder", { slug: "Encoder" })).toBe("encoder");
    expect(editorRole("/teacher", "teacher")).toBe("teacher");
  });
});

describe("resolveQuestionImageUrl", () => {
  it("leaves uploads and full URLs alone", () => {
    expect(resolveQuestionImageUrl("data:image/png;base64,AA")).toBe("data:image/png;base64,AA");
    expect(resolveQuestionImageUrl("https://cdn.example.com/a.png")).toBe("https://cdn.example.com/a.png");
  });

  it("points stored paths at the backend's public storage", () => {
    expect(resolveQuestionImageUrl("questions/a.png")).toMatch(/\/storage\/questions\/a\.png$/);
    expect(resolveQuestionImageUrl("storage/questions/a.png")).toMatch(/\/storage\/questions\/a\.png$/);
    expect(resolveQuestionImageUrl("")).toBeNull();
  });
});
