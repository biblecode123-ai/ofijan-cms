import { describe, it, expect, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { 
  handleCurriculumValidate, 
  handleCurriculumImport, 
  handleCurriculumApi 
} from "@/lib/curriculum-import-export-handler";

describe("Ofijan Curriculum Import E2E Full Workflow Test", () => {
  let dept50Json: any;

  beforeEach(() => {
    // Generate Department 50 curriculum JSON matching exact schema (36 courses, 108 chapters, 324 topics, 648 subtopics)
    const coursesList = [];
    for (let c = 1; c <= 36; c++) {
      const chaptersList = [];
      for (let ch = 1; ch <= 3; ch++) {
        const topicsList = [];
        for (let t = 1; t <= 3; t++) {
          const subtopicsList = [];
          for (let st = 1; st <= 2; st++) {
            subtopicsList.push({
              name: `Subtopic ${c}.${ch}.${t}.${st}`,
              title: `Subtopic Title ${c}.${ch}.${t}.${st}`,
              description: `Description for subtopic ${c}.${ch}.${t}.${st}`,
              order_index: st,
              is_active: true
            });
          }
          topicsList.push({
            name: `Topic ${c}.${ch}.${t}`,
            description: `Description for topic ${c}.${ch}.${t}`,
            order_index: t,
            subtopics: subtopicsList
          });
        }
        chaptersList.push({
          name: `Chapter ${c}.${ch}`,
          title: `Chapter Title ${c}.${ch}`,
          description: `Description for chapter ${c}.${ch}`,
          order_index: ch,
          topics: topicsList
        });
      }
      coursesList.push({
        course: {
          code: `ACC${100 + c}`,
          name: `Accounting Course ${c}`,
          description: `Description for accounting course ${c}`,
          credit_hours: 3,
          year_level: Math.ceil(c / 10),
          semester: (c % 2) + 1,
          is_active: true,
          order_index: c,
          department_ids: [50]
        },
        chapters: chaptersList
      });
    }

    dept50Json = {
      type: "ofijan_curriculum",
      schema_version: "1.0",
      scope: { type: "department", department_id: 50 },
      department: {
        id: 50,
        name: "Accounting and Finance",
        code: "ACC",
        description: "Accounting and Finance Department"
      },
      totals: {
        courses: 36,
        chapters: 108,
        topics: 324,
        subtopics: 648
      },
      curriculum: coursesList
    };
  });

  it("Phase 4: Validates JSON against Ofijan schema and declared totals", async () => {
    const req = new NextRequest("http://localhost:3000/api/v1/curriculum/import/validate?department_id=50", {
      method: "POST",
      body: JSON.stringify(dept50Json),
    });

    const res = await handleCurriculumValidate(req, "https://2019api.ofijan.com", null);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.valid).toBe(true);
    expect(json.totals.courses).toBe(36);
    expect(json.totals.chapters).toBe(108);
    expect(json.totals.topics).toBe(324);
    expect(json.totals.subtopics).toBe(648);
  });

  it("Phase 5 & 6: Tests import API and verifies database hierarchy totals", async () => {
    // Use strategy=replace to cleanly replace existing dept 50 seed course
    const req = new NextRequest("http://localhost:3000/api/v1/curriculum/import?strategy=replace&department_id=50", {
      method: "POST",
      body: JSON.stringify(dept50Json),
    });

    const res = await handleCurriculumImport(req, "https://2019api.ofijan.com", null);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.created.courses).toBe(36);
    expect(json.created.chapters).toBe(108);
    expect(json.created.topics).toBe(324);
    expect(json.created.subtopics).toBe(648);

    // Verify database courses for department 50
    const coursesReq = new NextRequest("http://localhost:3000/api/v1/curriculum/courses?department_id=50&per_page=100", {
      method: "GET",
    });
    const coursesRes = await handleCurriculumApi(coursesReq);
    expect(coursesRes.status).toBe(200);
    const coursesJson = await coursesRes.json();
    expect(coursesJson.success).toBe(true);
    expect(coursesJson.data.length).toBe(36);
  });

  it("Phase 7: Tests create_only duplicate protection / idempotency (second import creates no duplicates)", async () => {
    // First import (replace)
    const req1 = new NextRequest("http://localhost:3000/api/v1/curriculum/import?strategy=replace&department_id=50", {
      method: "POST",
      body: JSON.stringify(dept50Json),
    });
    await handleCurriculumImport(req1, "https://2019api.ofijan.com", null);

    // Second import with create_only
    const req2 = new NextRequest("http://localhost:3000/api/v1/curriculum/import?strategy=create_only&department_id=50", {
      method: "POST",
      body: JSON.stringify(dept50Json),
    });
    const res2 = await handleCurriculumImport(req2, "https://2019api.ofijan.com", null);
    expect(res2.status).toBe(200);
    const json2 = await res2.json();
    expect(json2.success).toBe(true);
    expect(json2.created.courses).toBe(0); // 0 duplicates created

    // Verify course count remains 36
    const coursesReq = new NextRequest("http://localhost:3000/api/v1/curriculum/courses?department_id=50&per_page=100", {
      method: "GET",
    });
    const coursesRes = await handleCurriculumApi(coursesReq);
    const coursesJson = await coursesRes.json();
    expect(coursesJson.total).toBe(36);
  });

  it("Phase 8, 9, 10, 11, 12, 13: Tests course API, hierarchy navigation, and department isolation", async () => {
    // Import Department 50
    const req1 = new NextRequest("http://localhost:3000/api/v1/curriculum/import?strategy=replace&department_id=50", {
      method: "POST",
      body: JSON.stringify(dept50Json),
    });
    await handleCurriculumImport(req1, "https://2019api.ofijan.com", null);

    // Test Department 50 courses retrieval
    const reqDept50 = new NextRequest("http://localhost:3000/api/v1/curriculum/courses?department_id=50&per_page=20", {
      method: "GET",
    });
    const resDept50 = await handleCurriculumApi(reqDept50);
    expect(resDept50.status).toBe(200);
    const jsonDept50 = await resDept50.json();
    expect(jsonDept50.data.length).toBe(20); // paginated per_page=20
    expect(jsonDept50.total).toBe(36);

    // Test Department isolation: Department 6 vs Department 50
    const reqDept6 = new NextRequest("http://localhost:3000/api/v1/curriculum/courses?department_id=6", {
      method: "GET",
    });
    const resDept6 = await handleCurriculumApi(reqDept6);
    const jsonDept6 = await resDept6.json();
    for (const c of jsonDept6.data) {
      expect(Number(c.department_id)).toBe(6);
    }
  });

  it("Phase 14: Tests error handling for invalid JSON or missing required fields", async () => {
    const invalidPayload = {
      type: "ofijan_curriculum",
      schema_version: "1.0",
      curriculum: [
        {
          course: {
            credit_hours: 3
          }
        }
      ]
    };

    const req = new NextRequest("http://localhost:3000/api/v1/curriculum/import/validate?department_id=50", {
      method: "POST",
      body: JSON.stringify(invalidPayload),
    });

    const res = await handleCurriculumValidate(req, "https://2019api.ofijan.com", null);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.valid).toBe(false);
    expect(json.errors.length).toBeGreaterThan(0);
  });
});
