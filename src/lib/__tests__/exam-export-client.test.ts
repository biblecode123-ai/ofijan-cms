// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { examImportApi } from "@/lib/api";

function jsonResponse(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 403 ? "Forbidden" : "OK",
    json: async () => body,
  };
}

describe("examImportApi.export", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("token", "admin-token");
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("preserves export metadata and exact exam/question totals", async () => {
    const payload = {
      version: "1.0",
      total_exams: 2,
      total_questions: 37,
      exams: [
        { id: 101, exam_title: "Exam A", questions: Array.from({ length: 20 }, (_, id) => ({ id })) },
        { id: 102, exam_title: "Exam B", questions: Array.from({ length: 17 }, (_, id) => ({ id })) },
      ],
      data: [],
    };
    vi.mocked(fetch).mockResolvedValue(jsonResponse(200, payload) as Response);

    const result = await examImportApi.export({ department_id: 1 });

    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(String(url)).toBe("/api/v1/admin/exams/export?department_id=1");
    expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer admin-token");
    expect(result.total_exams).toBe(2);
    expect(result.total_questions).toBe(37);
    expect(result.exams).toHaveLength(2);
  });

  it("surfaces a backend 403 instead of treating the export as successful", async () => {
    vi.mocked(fetch).mockResolvedValue(
      jsonResponse(403, { message: "Administrator permission required." }) as Response
    );

    await expect(examImportApi.export({ department_id: 1 })).rejects.toThrow(
      "Administrator permission required."
    );
  });
});
