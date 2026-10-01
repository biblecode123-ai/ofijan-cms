// @vitest-environment jsdom
//
// Client-side regression tests for department creation.
//
// The backend answers POST /departments with 204 No Content. That is a
// SUCCESS: departmentApi.create must resolve (not throw), and only genuine
// failures should reach the UI — carrying their real status/message so the
// admin page can show a specific reason instead of the opaque
// "All department creation endpoints failed".

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { departmentApi } from "@/lib/api";

function jsonResponse(status: number, body?: unknown) {
  const headers = new Headers();
  if (body !== undefined) headers.set("content-type", "application/json");
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 204 ? "No Content" : "Error",
    headers,
    text: async () => (body === undefined ? "" : JSON.stringify(body)),
    json: async () => {
      if (body === undefined) throw new SyntaxError("Unexpected end of JSON input");
      return body;
    },
  };
}

const PAYLOAD = { name: "Computer Science", college_id: 1 };

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  localStorage.setItem("token", "admin-token");
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("departmentApi.create — 204 No Content success", () => {
  it("resolves when the backend answers 204 (nothing to parse)", async () => {
    fetchMock.mockResolvedValue(jsonResponse(204));

    await expect(departmentApi.create(PAYLOAD)).resolves.toEqual({});

    // Exactly one attempt — a success must never fall through to the next
    // endpoint shape (that loop is what produced the generic failure).
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/v1/departments");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual(PAYLOAD);
    expect(init.headers.Authorization).toBe("Bearer admin-token");
  });

  it("resolves when the backend answers 201 with the created department", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(201, { success: true, data: { id: 9, name: "Computer Science" } })
    );

    const created = await departmentApi.create(PAYLOAD);

    expect(created).toEqual({ id: 9, name: "Computer Science" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("departmentApi.create — real failures stay visible", () => {
  it("keeps the backend message and HTTP status instead of hiding them", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(404, { message: "Department store route does not exist." })
    );

    const error = await departmentApi.create(PAYLOAD).catch((e) => e);

    expect(error).toBeInstanceOf(Error);
    // Prefix keeps the historic message, the cause is appended after it.
    expect(error.message).toBe(
      "All department creation endpoints failed — Department store route does not exist."
    );
    // The admin page branches on status to show a specific toast
    // ("endpoint not found" / "no permission" / "POST not supported").
    expect(error.status).toBe(404);
  });

  it("propagates a permission failure (403)", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(403, { message: "This action is forbidden." })
    );

    const error = await departmentApi.create(PAYLOAD).catch((e) => e);

    expect(error.message).toContain("This action is forbidden.");
    expect(error.status).toBe(403);
  });

  it("propagates a method-not-allowed failure (405)", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(405, { message: "The POST method is not supported for this route." })
    );

    const error = await departmentApi.create(PAYLOAD).catch((e) => e);

    expect(error.message).toContain("not supported");
    expect(error.status).toBe(405);
  });

  it("tries the fallback endpoint shapes before giving up", async () => {
    fetchMock.mockResolvedValue(jsonResponse(404, { message: "Not found" }));

    await departmentApi.create(PAYLOAD).catch(() => {});

    const urls = fetchMock.mock.calls.map((c) => c[0]);
    expect(urls).toEqual([
      "/api/v1/departments",
      "/api/v1/admin/departments",
      "/api/v1/departments/create",
    ]);
  });
});
