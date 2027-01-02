// The CMS curriculum pages used to be answered by an in-memory store inside
// the proxy, so edits never reached the database. By default the proxy now
// forwards /curriculum requests to Laravel's /api/curriculum/* routes, with
// the caller's own token. CURRICULUM_SOURCE=store keeps the old store.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/proxy/backend-role", () => ({
  resolveBackendRole: vi.fn(async () => ({ status: "ok", role: "admin" })),
}));

import { GET, POST } from "@/app/api/[...path]/route";
import { curriculumBackendUrl, curriculumSource, isCurriculumPath } from "@/lib/curriculum-source";

const BASE = "https://2019api.ofijan.com";

function params(path: string[]) {
  return { params: Promise.resolve({ path }) };
}

function jsonResponse(status: number, body: unknown) {
  const text = JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: "OK",
    headers: new Headers({ "content-type": "application/json" }),
    text: async () => text,
    json: async () => JSON.parse(text),
  };
}

let fetchMock: ReturnType<typeof vi.fn>;
const originalSource = process.env.CURRICULUM_SOURCE;

beforeEach(() => {
  delete process.env.CURRICULUM_SOURCE;
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  if (originalSource === undefined) delete process.env.CURRICULUM_SOURCE;
  else process.env.CURRICULUM_SOURCE = originalSource;
});

describe("curriculum-source helpers", () => {
  it("defaults to the backend and only uses the store when asked", () => {
    expect(curriculumSource({})).toBe("backend");
    expect(curriculumSource({ CURRICULUM_SOURCE: "backend" })).toBe("backend");
    expect(curriculumSource({ CURRICULUM_SOURCE: " Store " })).toBe("store");
  });

  it("recognises curriculum paths only", () => {
    expect(isCurriculumPath("/curriculum/courses")).toBe(true);
    expect(isCurriculumPath("/admin/curriculum/export")).toBe(true);
    expect(isCurriculumPath("/curriculum")).toBe(true);
    expect(isCurriculumPath("/curriculumx")).toBe(false);
    expect(isCurriculumPath("/courses")).toBe(false);
  });

  it("builds the Laravel URL without /v1 or /admin", () => {
    expect(curriculumBackendUrl(BASE, "/curriculum/courses", "")).toBe(`${BASE}/api/curriculum/courses`);
    expect(curriculumBackendUrl(`${BASE}/api/`, "/admin/curriculum/export/department/4", "?x=1")).toBe(
      `${BASE}/api/curriculum/export/department/4?x=1`
    );
    expect(curriculumBackendUrl(BASE, "/courses", "")).toBeNull();
    expect(curriculumBackendUrl(BASE, "/curriculum/../users", "")).toBeNull();
  });
});

describe("curriculum requests through the proxy", () => {
  it("forwards a course create to Laravel with the caller's token", async () => {
    fetchMock.mockResolvedValue(jsonResponse(201, { success: true, data: { id: 7, name: "Physics I" } }));

    const req = new NextRequest("http://localhost:3000/api/v1/curriculum/courses", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer 12|abcdefghijklmnop" },
      body: JSON.stringify({ name: "Physics I", department_id: 3 }),
    });
    const res = await POST(req, params(["v1", "curriculum", "courses"]));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${BASE}/api/curriculum/courses`);
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe("Bearer 12|abcdefghijklmnop");
    expect(JSON.parse(init.body)).toEqual({ name: "Physics I", department_id: 3 });
    expect(res.status).toBe(201);
    expect((await res.json()).data.id).toBe(7);
  });

  it("passes Laravel's refusal straight back", async () => {
    fetchMock.mockResolvedValue(jsonResponse(403, { message: "Forbidden" }));

    const req = new NextRequest("http://localhost:3000/api/v1/curriculum/versions/department/3", {
      headers: { authorization: "Bearer 12|abcdefghijklmnop" },
    });
    const res = await GET(req, params(["v1", "curriculum", "versions", "department", "3"]));

    expect(fetchMock.mock.calls[0][0]).toBe(`${BASE}/api/curriculum/versions/department/3`);
    expect(res.status).toBe(403);
  });

  it("refuses a request with no token without calling Laravel", async () => {
    const req = new NextRequest("http://localhost:3000/api/v1/curriculum/courses", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "x" }),
    });
    const res = await POST(req, params(["v1", "curriculum", "courses"]));

    expect(res.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps using the in-memory store when CURRICULUM_SOURCE=store", async () => {
    process.env.CURRICULUM_SOURCE = "store";

    const req = new NextRequest("http://localhost:3000/api/v1/curriculum/department/999999/courses", {
      headers: { authorization: "Bearer 12|abcdefghijklmnop" },
    });
    const res = await GET(req, params(["v1", "curriculum", "department", "999999", "courses"]));

    expect(fetchMock).not.toHaveBeenCalled();
    expect(res.status).toBe(200);
  });

  describe("department import errors are never hidden by the in-memory store", () => {
    const deptImport = () =>
      new NextRequest("http://localhost:3000/api/v1/curriculum/import/department/6?strategy=create_only", {
        method: "POST",
        headers: { authorization: "Bearer 12|abcdefghijklmnop", "content-type": "application/json" },
        body: JSON.stringify({ type: "ofijan_curriculum", schema_version: "1.0", curriculum: [] }),
      });
    const call = () => POST(deptImport(), params(["v1", "curriculum", "import", "department", "6"]));

    it("passes a Laravel 500 back with its message", async () => {
      fetchMock.mockResolvedValueOnce(
        jsonResponse(500, { success: false, message: "The import failed and nothing was saved: Array to string conversion" })
      );
      const res = await call();
      const body = await res.json();

      expect(fetchMock.mock.calls[0][0]).toBe(`${BASE}/api/curriculum/import/department/6?strategy=create_only`);
      expect(res.status).toBe(500);
      expect(body.success).toBe(false);
      expect(body.message).toContain("Array to string conversion");
    });

    it("passes a Laravel 404 back instead of importing into memory", async () => {
      fetchMock.mockResolvedValueOnce(jsonResponse(404, { success: false, message: "Department not found." }));
      const res = await call();

      expect(res.status).toBe(404);
      expect((await res.json()).message).toBe("Department not found.");
    });

    it("turns an HTML error page into a clear JSON error", async () => {
      fetchMock.mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: "Internal Server Error",
        headers: new Headers({ "content-type": "text/html" }),
        text: async () => "<html><body>Fatal error: Maximum execution time exceeded</body></html>",
      });
      const res = await call();
      const body = await res.json();

      expect(res.status).toBe(500);
      expect(body.success).toBe(false);
      expect(body.message).toContain("error page");
    });

    it("says the server is slow instead of faking success on a timeout", async () => {
      fetchMock.mockRejectedValueOnce(Object.assign(new Error("timed out"), { name: "TimeoutError" }));
      const res = await call();
      const body = await res.json();

      expect(res.status).toBe(504);
      expect(body.success).toBe(false);
      expect(body.message).toContain("took too long");
    });

    it("says the server can't be reached on a network error", async () => {
      fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
      const res = await call();

      expect(res.status).toBe(502);
      expect((await res.json()).success).toBe(false);
    });

    it("passes a successful import result through unchanged", async () => {
      const result = { success: true, strategy: "create", created: { courses: 0, chapters: 132, topics: 596, subtopics: 1742 } };
      fetchMock.mockResolvedValueOnce(jsonResponse(200, result));
      const res = await call();

      expect(res.status).toBe(200);
      expect(await res.json()).toEqual(result);
    });
  });
});
