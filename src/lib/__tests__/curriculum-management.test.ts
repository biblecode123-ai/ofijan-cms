import { describe, it, expect, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { handleCurriculumApi, handleCurriculumValidate, handleCurriculumImport } from "@/lib/curriculum-import-export-handler";
import { curriculumStore } from "@/lib/curriculum-store";

describe("Curriculum Management Module", () => {
  beforeEach(() => {
    // Reset or seed store if needed
  });

  it("validates valid curriculum JSON structure", async () => {
    const validPayload = {
      type: "ofijan_curriculum",
      schema_version: "1.0",
      scope: "department",
      department: { id: 6, name: "Accounting and Finance" },
      totals: { courses: 1, chapters: 1, topics: 1, subtopics: 1 },
      curriculum: [
        {
          course: {
            code: "ACC102",
            name: "Financial Accounting II",
            description: "Advanced accounting",
            credit_hours: 3,
            year_level: 1,
            semester: 2,
            is_active: true,
          },
          chapters: [
            {
              name: "Chapter 1: Partnerships",
              order_index: 1,
              description: "Partnership accounting",
              topics: [
                {
                  name: "Topic 1: Formation",
                  order_index: 1,
                  description: "Partnership formation",
                  subtopics: [
                    {
                      name: "Subtopic 1: Capital Accounts",
                      order_index: 1,
                      description: "Capital accounts tracking",
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };

    const req = new NextRequest("http://localhost:3000/api/v1/curriculum/import/validate?department_id=6", {
      method: "POST",
      body: JSON.stringify(validPayload),
    });

    const res = await handleCurriculumValidate(req, "https://2019api.ofijan.com", null);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.valid).toBe(true);
    expect(json.totals.courses).toBe(1);
    expect(json.totals.chapters).toBe(1);
    expect(json.totals.topics).toBe(1);
    expect(json.totals.subtopics).toBe(1);
  });

  it("imports curriculum JSON with create_only strategy successfully", async () => {
    const importPayload = {
      type: "ofijan_curriculum",
      schema_version: "1.0",
      scope: "department",
      department: { id: 6, name: "Accounting and Finance" },
      totals: { courses: 1, chapters: 1, topics: 1, subtopics: 1 },
      curriculum: [
        {
          course: {
            code: "ACC201",
            name: "Managerial Accounting",
            description: "Cost accounting and budgeting",
            credit_hours: 3,
            year_level: 2,
            semester: 1,
            is_active: true,
          },
          chapters: [
            {
              name: "Chapter 1: Cost Behavior",
              order_index: 1,
              description: "Fixed and variable costs",
              topics: [
                {
                  name: "Topic 1: Cost-Volume-Profit",
                  order_index: 1,
                  description: "CVP analysis",
                  subtopics: [
                    {
                      name: "Subtopic 1: Break-even Point",
                      order_index: 1,
                      description: "Calculation of break-even",
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };

    const req = new NextRequest("http://localhost:3000/api/v1/curriculum/import?strategy=create_only&department_id=6", {
      method: "POST",
      body: JSON.stringify(importPayload),
    });

    const res = await handleCurriculumImport(req, "https://2019api.ofijan.com", null);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.created.courses).toBe(1);
    expect(json.created.chapters).toBe(1);
  });

  it("retrieves department courses via API handler", async () => {
    const req = new NextRequest("http://localhost:3000/api/v1/curriculum/courses?department_id=6&per_page=20", {
      method: "GET",
    });

    const res = await handleCurriculumApi(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(Array.isArray(json.data)).toBe(true);
    expect(json.data.length).toBeGreaterThan(0);
  });

  it("imports multiple courses correctly from alternative structures (courses array)", async () => {
    const multiCoursePayload = {
      type: "ofijan_curriculum",
      courses: [
        {
          code: "MTH101",
          name: "Calculus I",
          chapters: [{ name: "Limits" }]
        },
        {
          code: "MTH102",
          name: "Calculus II",
          chapters: [{ name: "Integration" }]
        }
      ]
    };

    const req = new NextRequest("http://localhost:3000/api/v1/curriculum/import?strategy=create_only&department_id=6", {
      method: "POST",
      body: JSON.stringify(multiCoursePayload),
    });

    const res = await handleCurriculumImport(req, "https://2019api.ofijan.com", null);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.created.courses).toBe(2);
  });

  it("retrieves topics by chapter with colon-separated ID successfully", async () => {
    const req = new NextRequest("http://localhost:3000/api/curriculum/topics/chapter/1:1", {
      method: "GET",
    });

    const res = await handleCurriculumApi(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(Array.isArray(json.topics || json.data)).toBe(true);
  });

  it("strips embedded structural numbering prefixes while preserving legitimate numbers (IFRS 9)", async () => {
    const payload = {
      type: "ofijan_curriculum",
      courses: [
        {
          code: "ACC305",
          name: "Introduction to IFRS 9",
          chapters: [
            {
              name: "Chapter 1: Standards",
              topics: [
                {
                  name: "1.1 Bacteria",
                  subtopics: [
                    { name: "1.1.1 Accounting Concepts" }
                  ]
                }
              ]
            }
          ]
        }
      ]
    };

    const req = new NextRequest("http://localhost:3000/api/v1/curriculum/import?strategy=create_only&department_id=6", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    const res = await handleCurriculumImport(req, "https://2019api.ofijan.com", null);
    expect(res.status).toBe(200);

    // Verify stored name is clean
    const topicsList = curriculumStore.getTopics();
    const importedTopic = topicsList.find(tp => tp.topic_name === "Bacteria");
    expect(importedTopic).toBeDefined();

    // Verify course name preserved legitimate number "IFRS 9"
    const course = curriculumStore.getCourses({ department_id: 6, search: "IFRS 9" });
    expect(course.data.length).toBe(1);
    expect(course.data[0].name).toBe("Introduction to IFRS 9");
  });

  it("generates database audit report successfully", () => {
    const audit = curriculumStore.auditDatabase();
    expect(audit.success).toBe(true);
    expect(audit.summary).toBeDefined();
    expect(Array.isArray(audit.issues)).toBe(true);
    expect(Array.isArray(audit.duplicates)).toBe(true);
  });
});
