import { describe, it, expect } from "vitest";

// Use E2E_API_BASE if set, otherwise default to the production API
const API_BASE = (process.env.E2E_API_BASE || "https://ofijan.barakaagroplc.com/api/v1").replace(/\/$/, "");

describe("Short Note Create - API Debug", () => {
    it("should fetch chapters for a known course", async () => {
        // This is a test to verify if the endpoint exists and works.
        // I'll need a valid courseId. For this test to work without credentials,
        // it assumes /courses or /chapters/course/{id} is public or the test runner is authenticated.
        
        // If this test fails, it suggests the endpoint /chapters/course/ is broken or unauthorized.
        
        // 1. Try to fetch courses to get a valid courseId
        const resCourses = await fetch(`${API_BASE}/courses?per_page=1`, {
            headers: { "Accept": "application/json" }
        });
        const courses = await resCourses.json();
        
        if (courses.data && courses.data.length > 0) {
            const courseId = courses.data[0].id;
            
            // 2. Try to fetch chapters for this courseId
            const resChapters = await fetch(`${API_BASE}/chapters/course/${courseId}`, {
                headers: { "Accept": "application/json" }
            });
            
            expect(resChapters.status).toBe(200);
        } else {
            console.warn("No courses found to test chapter fetching.");
        }
    });
});
