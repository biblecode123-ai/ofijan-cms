import { describe, it, expect } from "vitest";
import {
  buildCourseImportDocument,
  buildCourseImportTemplate,
  extractChaptersForCourse,
} from "@/lib/curriculum-course-import";

const course = {
  id: 5500,
  name: "Introduction to Management",
  code: "MGMT-101",
  credit_hours: 3,
  is_active: true,
};

const chapters = [
  {
    name: "Chapter 1: Planning",
    order_index: 1,
    topics: [
      {
        name: "Topic 1.1: Goals",
        order_index: 1,
        subtopics: [{ name: "Subtopic 1.1.1: SMART goals", order_index: 1 }],
      },
    ],
  },
];

describe("per-course chapters import", () => {
  it("accepts a bare chapters list", () => {
    expect(extractChaptersForCourse({ chapters }, course)).toEqual(chapters);
  });

  it("accepts an exported curriculum document and picks this course", () => {
    const doc = {
      type: "ofijan_curriculum",
      curriculum: [
        { course: { code: "OTHER-1", name: "Other Course" }, chapters: [{ name: "X" }] },
        { course: { code: "MGMT-101", name: "Introduction to Management" }, chapters },
      ],
    };
    expect(extractChaptersForCourse(doc, course)).toEqual(chapters);
  });

  it("refuses a file whose course entries do not include this course", () => {
    const doc = {
      curriculum: [
        { course: { code: "OTHER-1", name: "Other" }, chapters },
        { course: { code: "OTHER-2", name: "Another" }, chapters },
      ],
    };
    expect(() => extractChaptersForCourse(doc, course)).toThrow(/no course entry that matches/);
  });

  it("accepts a bare array of chapters", () => {
    expect(extractChaptersForCourse(chapters, course)).toEqual(chapters);
  });

  it("wraps the chapters under the target course so no new course is created", () => {
    const parsed = {
      course: { code: "SOMETHING-ELSE", name: "Wrong name" },
      chapters,
    };
    const doc = buildCourseImportDocument(parsed, course, { id: 6, name: "Business" });

    expect(doc.type).toBe("ofijan_curriculum");
    expect(doc.curriculum).toHaveLength(1);
    expect(doc.curriculum[0].course).toMatchObject({
      code: "MGMT-101",
      name: "Introduction to Management",
      department_ids: [6],
    });
    expect(doc.curriculum[0].chapters).toEqual(chapters);
    expect(doc.scope).toEqual({ type: "course", course_id: 5500 });
  });

  it("rejects a file with no chapters", () => {
    expect(() => buildCourseImportDocument({ topics: [] }, course, { id: 6 })).toThrow(/No chapters/);
  });

  it("builds a template that can be imported again", () => {
    const template = buildCourseImportTemplate(course);
    expect(template.course.code).toBe("MGMT-101");
    const doc = buildCourseImportDocument(template, course, { id: 6 });
    expect(doc.curriculum[0].chapters).toHaveLength(1);
    expect(doc.curriculum[0].chapters[0].topics[0].subtopics).toHaveLength(1);
  });
});
