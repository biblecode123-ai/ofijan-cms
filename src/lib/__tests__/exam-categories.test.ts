// Unit tests for exam-category CREATION and DISPLAY.
//
// Creation  — POST /api/exam-categories (the proxy the admin form calls) plus
//             the payload/validation helpers behind the create dialog.
// Display   — GET  /api/exam-categories (list unwrapping the table renders)
//             plus the normalize/filter pipeline shared with the page.
//
// The route handlers are exercised directly with a stubbed global fetch so no
// network call ever leaves the process.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/exam-categories/route";
import { getBackendBaseUrl } from "@/lib/backend-url";
import {
  buildCategoryPayload,
  buildCategoryDisplayList,
  extractCategoryList,
  filterCategoryList,
  normalizeCategoryForDisplay,
  validateCategoryForm,
} from "@/lib/exam-categories";

const ROUTE = `${getBackendBaseUrl()}/api/v1/exam-categories`;

/** Minimal fetch double — the proxy only reads status + JSON body. */
function jsonResponse(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

function makeRequest(headers: Record<string, string> = {}, body?: string) {
  return new NextRequest("http://localhost:3000/api/exam-categories", {
    method: body === undefined ? "GET" : "POST",
    headers,
    ...(body === undefined ? {} : { body }),
  });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// ============================================================================
//  Creation
// ============================================================================

describe("POST /api/exam-categories — creation", () => {
  const payload = { name: "Anatomy", category_name: "Anatomy", description: "Bone stuff" };

  it("proxies the form body to the backend as a POST", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(201, { data: { id: 7, name: "Anatomy" } })
    );

    const res = await POST(
      makeRequest(
        { authorization: "Bearer admin-token", "content-type": "application/json" },
        JSON.stringify(payload)
      )
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(ROUTE);
    expect(init.method).toBe("POST");
    expect(init.body).toBe(JSON.stringify(payload));
    expect(init.headers.Authorization).toBe("Bearer admin-token");
    expect(res.status).toBe(201);
  });

  it("unwraps the backend envelope and reports success", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(201, { data: { id: 7, name: "Anatomy" } })
    );

    const body = await (await POST(makeRequest({}, JSON.stringify(payload)))).json();

    expect(body).toEqual({ success: true, data: { id: 7, name: "Anatomy" } });
  });

  it("propagates a backend validation failure as success: false", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(422, { message: "The name field is required.", errors: { name: ["required"] } })
    );

    const res = await POST(makeRequest({}, JSON.stringify({ name: "" })));
    const body = await res.json();

    expect(res.status).toBe(422);
    expect(body.success).toBe(false);
    expect(body.data.message).toContain("name field is required");
  });

  it("returns 503 when the backend is unreachable", async () => {
    fetchMock.mockRejectedValue(new Error("ECONNREFUSED"));

    const res = await POST(makeRequest({}, JSON.stringify(payload)));
    const body = await res.json();

    expect(res.status).toBe(503);
    expect(body).toEqual({ success: false, message: "Backend unreachable" });
  });
});

describe("create-category payload helpers", () => {
  it("rejects an empty or whitespace-only name", () => {
    expect(validateCategoryForm({ name: "" })).toBe("Category name is required");
    expect(validateCategoryForm({ name: "   " })).toBe("Category name is required");
    expect(validateCategoryForm({})).toBe("Category name is required");
  });

  it("accepts a name and ignores a missing description", () => {
    expect(validateCategoryForm({ name: "Anatomy" })).toBeNull();
  });

  it("mirrors the name into the legacy category_name column", () => {
    expect(buildCategoryPayload({ name: "Anatomy", description: "Bones" })).toEqual({
      name: "Anatomy",
      category_name: "Anatomy",
      description: "Bones",
    });
  });

  it("defaults a missing description to an empty string", () => {
    expect(buildCategoryPayload({ name: "Anatomy" })).toEqual({
      name: "Anatomy",
      category_name: "Anatomy",
      description: "",
    });
  });
});

// ============================================================================
//  Display
// ============================================================================

describe("GET /api/exam-categories — display", () => {
  it("returns the backend list unwrapped for the table", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(200, {
        data: [
          { id: 1, name: "Anatomy", question_count: 4 },
          { id: 2, category_name: "Chemistry" },
        ],
      })
    );

    const res = await GET(makeRequest({ authorization: "Bearer admin-token" }));
    const body = await res.json();

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(ROUTE);
    expect(init.method).toBe("GET");
    expect(init.headers.Authorization).toBe("Bearer admin-token");
    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data).toHaveLength(2);
    expect(body.data[0].name).toBe("Anatomy");
    expect(body.data[1].category_name).toBe("Chemistry");
  });

  it("passes a plain-array backend response through unchanged", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, [{ id: 1, name: "Anatomy" }]));

    const body = await (await GET(makeRequest())).json();

    expect(body.success).toBe(true);
    expect(body.data).toEqual([{ id: 1, name: "Anatomy" }]);
  });

  it("renders an empty list instead of failing the page when the backend dies", async () => {
    fetchMock.mockRejectedValue(new Error("ECONNREFUSED"));

    const res = await GET(makeRequest());
    const body = await res.json();

    expect(res.status).toBe(503);
    expect(body).toEqual({ success: false, message: "Backend unreachable", data: [] });
  });
});

describe("extractCategoryList", () => {
  it("accepts a bare array", () => {
    expect(extractCategoryList([{ id: 1 }])).toEqual([{ id: 1 }]);
  });

  it("unwraps { data: [...] }", () => {
    expect(extractCategoryList({ data: [{ id: 1 }] })).toEqual([{ id: 1 }]);
  });

  it("unwraps a double envelope { data: { data: [...] } }", () => {
    expect(extractCategoryList({ data: { data: [{ id: 1 }] } })).toEqual([{ id: 1 }]);
  });

  it("returns [] for null / garbage instead of crashing the table", () => {
    expect(extractCategoryList(null)).toEqual([]);
    expect(extractCategoryList(undefined)).toEqual([]);
    expect(extractCategoryList({ data: "nope" })).toEqual([]);
    expect(extractCategoryList({})).toEqual([]);
  });
});

describe("filterCategoryList", () => {
  const list = [
    { id: 1, name: "Anatomy", slug: "anatomy" },
    { id: 2, name: "Chemistry", description: "Organic chemistry basics" },
    { id: 3, name: "Physics", slug: "physics", description: "Mechanics" },
  ];

  it("returns everything for an empty query", () => {
    expect(filterCategoryList(list, "")).toHaveLength(3);
    expect(filterCategoryList(list, "   ")).toHaveLength(3);
  });

  it("matches name, slug and description case-insensitively", () => {
    expect(filterCategoryList(list, "ANAT").map((c) => c.id)).toEqual([1]);
    expect(filterCategoryList(list, "physics").map((c) => c.id)).toEqual([3]);
    expect(filterCategoryList(list, "organic").map((c) => c.id)).toEqual([2]);
  });

  it("returns [] when nothing matches", () => {
    expect(filterCategoryList(list, "zzz")).toEqual([]);
  });
});

describe("normalizeCategoryForDisplay", () => {
  it("falls back to category_name, then to 'Unnamed'", () => {
    expect(normalizeCategoryForDisplay({ id: 1, name: "Anatomy" }).name).toBe("Anatomy");
    expect(normalizeCategoryForDisplay({ id: 2, category_name: "Chemistry" }).name).toBe("Chemistry");
    expect(normalizeCategoryForDisplay({ id: 3 }).name).toBe("Unnamed");
  });

  it("defaults every text field the columns read", () => {
    const row = normalizeCategoryForDisplay({ id: 1, name: "Anatomy" });
    expect(row.description).toBe("");
    expect(row.slug).toBe("");
  });

  it("defaults missing counters to 0 so the table never renders undefined", () => {
    const row = normalizeCategoryForDisplay({ id: 1, name: "Anatomy" });
    expect(row.exam_count).toBe(0);
    expect(row.question_count).toBe(0);
    expect(row.active_exams).toBe(0);
    expect(row.total_questions).toBe(0);
  });

  it("keeps counters the backend did send (including a zero)", () => {
    const row = normalizeCategoryForDisplay({
      id: 1,
      name: "Anatomy",
      exam_count: 12,
      question_count: 0,
      active_exams: 3,
    });
    expect(row.exam_count).toBe(12);
    expect(row.question_count).toBe(0);
    expect(row.active_exams).toBe(3);
    expect(row.total_questions).toBe(0);
  });

  it("prefers an explicit total_questions over question_count", () => {
    const row = normalizeCategoryForDisplay({
      id: 1,
      name: "Anatomy",
      question_count: 5,
      total_questions: 9,
    });
    expect(row.total_questions).toBe(9);
  });
});

describe("buildCategoryDisplayList", () => {
  it("runs unwrap → filter → normalize in one call", () => {
    const response = {
      data: [
        { id: 1, category_name: "Anatomy", question_count: 4 },
        { id: 2, name: "Chemistry" },
      ],
    };

    const all = buildCategoryDisplayList(response);
    expect(all).toHaveLength(2);
    expect(all[0].name).toBe("Anatomy");
    expect(all[0].total_questions).toBe(4);

    const filtered = buildCategoryDisplayList(response, "chem");
    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe(2);
  });

  it("returns [] for an unusable response", () => {
    expect(buildCategoryDisplayList(null)).toEqual([]);
  });
});
