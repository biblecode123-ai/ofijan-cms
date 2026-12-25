import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { handleCurriculumValidate, handleCurriculumImport } from "@/lib/curriculum-import-export-handler";
import fs from "fs";
import path from "path";

describe("Ofijan Four Independent Curriculum JSON Templates", () => {
  const loadTemplate = (filename: string) => {
    const filePath = path.join(process.cwd(), filename);
    const content = fs.readFileSync(filePath, "utf-8");
    return JSON.parse(content);
  };

  it("validates and imports course-level template independently", async () => {
    const payload = loadTemplate("ofijan_course_template.json");
    
    // Validate
    const valReq = new NextRequest("http://localhost:3000/api/v1/curriculum/import/validate?department_id=1", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    const valRes = await handleCurriculumValidate(valReq, "https://2019api.ofijan.com", null);
    expect(valRes.status).toBe(200);
    const valJson = await valRes.json();
    expect(valJson.valid).toBe(true);
    expect(valJson.totals.courses).toBe(2);

    // Import
    const impReq = new NextRequest("http://localhost:3000/api/v1/curriculum/import?strategy=create_only&department_id=1", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    const impRes = await handleCurriculumImport(impReq, "https://2019api.ofijan.com", null);
    expect(impRes.status).toBe(200);
    const impJson = await impRes.json();
    expect(impJson.success).toBe(true);
  });

  it("validates and imports chapter-level template independently", async () => {
    const payload = loadTemplate("ofijan_chapter_template.json");

    const impReq = new NextRequest("http://localhost:3000/api/v1/curriculum/import?strategy=create_only&department_id=1", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    const impRes = await handleCurriculumImport(impReq, "https://2019api.ofijan.com", null);
    expect(impRes.status).toBe(200);
    const impJson = await impRes.json();
    expect(impJson.success).toBe(true);
    expect(impJson.created.chapters).toBe(2);
  });

  it("validates and imports topic-level template independently", async () => {
    const payload = loadTemplate("ofijan_topic_template.json");

    const impReq = new NextRequest("http://localhost:3000/api/v1/curriculum/import?strategy=create_only&department_id=1", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    const impRes = await handleCurriculumImport(impReq, "https://2019api.ofijan.com", null);
    expect(impRes.status).toBe(200);
    const impJson = await impRes.json();
    expect(impJson.success).toBe(true);
    expect(impJson.created.topics).toBe(2);
  });

  it("validates and imports subtopic-level template independently", async () => {
    const payload = loadTemplate("ofijan_subtopic_template.json");

    const impReq = new NextRequest("http://localhost:3000/api/v1/curriculum/import?strategy=create_only&department_id=1", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    const impRes = await handleCurriculumImport(impReq, "https://2019api.ofijan.com", null);
    const impJson = await impRes.json();
    if (impRes.status !== 200) {
      console.log("SUBTOPIC IMPORT ERROR:", impJson);
    }
    expect(impRes.status).toBe(200);
    expect(impJson.success).toBe(true);
    expect(impJson.created.subtopics).toBe(2);
  });
});
