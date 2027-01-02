// @vitest-environment jsdom
//
// fetchApi must keep the full 422 error body so the create-json page can show
// the real cause: the backend message, every field error, and the raw body.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fetchApi, ApiError } from "@/lib/api";

let fetchMock: ReturnType<typeof vi.fn>;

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

describe("fetchApi 422 error details", () => {
  it("keeps every field error and the full backend body", async () => {
    const longMessage = "The option text field is required. " + "x".repeat(900);
    const body = {
      message: "The given data was invalid.",
      errors: {
        "questions.0.options.0.option_text": [longMessage],
        "exam.category_id": ["The selected category id is invalid."],
      },
      backend_response: { trace_id: "abc-123" },
    };
    fetchMock.mockResolvedValue({
      ok: false,
      status: 422,
      statusText: "Unprocessable Content",
      json: async () => body,
    });

    let caught: any = null;
    try {
      await fetchApi("/admin/exams/create-new", { method: "POST", body: "{}" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ApiError);
    expect(caught.status).toBe(422);
    expect(caught.errors).toEqual(body.errors);
    expect(caught.errors["questions.0.options.0.option_text"][0]).toBe(longMessage);
    expect(caught.details).toEqual(body);
  });

  it("keeps a non-JSON 422 body as raw text", async () => {
    const raw = "<html><body>Fatal error: " + "detail ".repeat(120) + "</body></html>";
    fetchMock.mockResolvedValue({
      ok: false,
      status: 422,
      statusText: "Unprocessable Content",
      text: async () => raw,
    });

    let caught: any = null;
    try {
      await fetchApi("/admin/exams/create-new", { method: "POST", body: "{}" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ApiError);
    expect(caught.status).toBe(422);
    expect(caught.details.raw).toBe(raw);
  });
});
