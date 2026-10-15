// @vitest-environment jsdom
//
// Client-side exam-category tests for the two flows the admin screen owns:
//
// CREATION — categoryApi.create() is what the "Create Category" dialog calls.
//            Verifies the POST, the payload (name + legacy category_name),
//            the bearer token, and that a backend 422 surfaces as an error
//            instead of a silent success.
// DISPLAY  — categoryApi.getAll() is what the table loads from. Verifies the
//            proxied URL, pagination params and envelope unwrapping.
//
// Global fetch is stubbed, so no request leaves the process. Modules are
// re-imported per test because api.ts keeps a 5-minute list cache that would
// otherwise leak one test's response into the next.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { categoryApi } from "@/lib/api";
import { buildCategoryPayload, buildCategoryDisplayList } from "@/lib/exam-categories";

function jsonResponse(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: "OK",
    json: async () => body,
  };
}

let fetchMock: ReturnType<typeof vi.fn>;

/**
 * api.ts caches list responses for 5 minutes per endpoint, so the display
 * tests re-import a fresh module registry to guarantee an empty cache (the
 * creation path has no cache and uses the statically imported client).
 */
async function loadUncachedCategoryApi() {
  vi.resetModules();
  const mod = await import("@/lib/api");
  return mod.categoryApi;
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("token", "admin-token");
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

// ============================================================================
//  Creation
// ============================================================================

describe("categoryApi.create — exam category creation", () => {
  it("POSTs the create payload to the proxied endpoint", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(201, { success: true, data: { id: 9, name: "Anatomy" } })
    );

    const created = await categoryApi.create(
      buildCategoryPayload({ name: "Anatomy", description: "Bones" })
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/v1/exam-categories");
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe("Bearer admin-token");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(init.body)).toEqual({
      name: "Anatomy",
      category_name: "Anatomy",
      description: "Bones",
    });
    // fetchApi unwraps { data: ... } so the caller gets the created category.
    expect(created).toEqual({ id: 9, name: "Anatomy" });
  });

  it("throws the backend validation error instead of reporting success", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(422, {
        message: "The name field is required.",
        errors: { name: ["The name field is required."] },
      })
    );

    await expect(categoryApi.create(buildCategoryPayload({ name: "" }))).rejects.toThrow(
      /name field is required/
    );
  });

  it("throws when the network is down", async () => {
    fetchMock.mockRejectedValue(new Error("ECONNREFUSED"));

    await expect(
      categoryApi.create(buildCategoryPayload({ name: "Anatomy" }))
    ).rejects.toThrow(/Network error/);
  });
});

// ============================================================================
//  Display
// ============================================================================

describe("categoryApi.getAll — exam category display", () => {
  it("loads the proxied list and unwraps the envelope into rows", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(200, {
        success: true,
        data: [
          { id: 1, category_name: "Anatomy", question_count: 4 },
          { id: 2, name: "Chemistry", exam_count: 2 },
        ],
      })
    );
    const categoryApi = await loadUncachedCategoryApi();

    const rows = await categoryApi.getAll();

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toContain("/api/v1/exam-categories");
    expect(url).toContain("page=1");
    expect(url).toContain("per_page=100");
    expect(init.headers.Authorization).toBe("Bearer admin-token");

    expect(Array.isArray(rows)).toBe(true);
    expect(rows).toHaveLength(2);

    // What the table actually renders: the raw rows piped through the shared
    // display normalization (legacy name fallback + counter defaults).
    const display = buildCategoryDisplayList(rows);
    expect(display[0].name).toBe("Anatomy");
    expect(display[0].total_questions).toBe(4);
    expect(display[1].name).toBe("Chemistry");
    expect(display[1].exam_count).toBe(2);
    expect(display[1].description).toBe("");
  });

  it("rejects with a message naming the endpoint when the list cannot load", async () => {
    fetchMock.mockResolvedValue(jsonResponse(500, { message: "A database error occurred" }));
    const categoryApi = await loadUncachedCategoryApi();

    await expect(categoryApi.getAll()).rejects.toThrow(/exam-categories/);
  });
});
