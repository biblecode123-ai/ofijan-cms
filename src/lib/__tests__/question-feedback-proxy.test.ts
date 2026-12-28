// Admin > Exam feedback used to be answered by a made-up store inside the
// proxy (three fake reports), so the page never showed what students sent.
// The proxy must now forward every /admin/question-feedback call to Laravel
// with the admin's own token and pass the real answer back.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/proxy/backend-role", () => ({
  resolveBackendRole: vi.fn(async () => ({ status: "ok", role: "admin" })),
}));
import { DELETE, GET, PATCH } from "@/app/api/[...path]/route";

const TOKEN = "Bearer 12|abcdefghijklmnop";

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
    clone() {
      return jsonResponse(status, body);
    },
  };
}

const realReport = {
  id: 412,
  feedback_type: "wrong_answer",
  comment: "Answer C is correct, the key says B.",
  status: "pending",
  admin_notes: null,
  resolved_at: null,
  question: { id: 9031, text: "<p>Which ratio measures liquidity?</p>" },
  exam: { id: 55, title: "Accounting Exit Exam 2025", via: "attempt" },
  exam_attempt_id: 8812,
  user: { id: 3301, name: "Selam Tesfaye", email: "selam@example.com" },
  created_at: "2026-12-19T08:12:00+00:00",
};

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("exam feedback through the proxy", () => {
  it("lists the reports Laravel returns, with the admin's token and filters", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(200, {
        success: true,
        data: [realReport],
        meta: { current_page: 1, last_page: 1, per_page: 20, total: 1 },
      })
    );

    const req = new NextRequest(
      "http://localhost:3000/api/v1/admin/question-feedback?status=pending&type=wrong_answer&page=1&per_page=20",
      { headers: { authorization: TOKEN } }
    );
    const res = await GET(req, params(["v1", "admin", "question-feedback"]));

    expect(fetchMock).toHaveBeenCalled();
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("/api/v1/admin/question-feedback?status=pending&type=wrong_answer&page=1&per_page=20");
    expect(init.headers.Authorization ?? init.headers.authorization).toBe(TOKEN);

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].user.name).toBe("Selam Tesfaye");
    expect(body.meta.total).toBe(1);
    // None of the old demo reports.
    expect(JSON.stringify(body)).not.toContain("Abebe Kebede");
  });

  it("reads the counts from Laravel", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(200, {
        success: true,
        data: { total: 37, pending: 30, resolved: 7, by_type: { wrong_answer: 20 }, can_resolve: true },
      })
    );

    const req = new NextRequest("http://localhost:3000/api/v1/admin/question-feedback/stats", {
      headers: { authorization: TOKEN },
    });
    const res = await GET(req, params(["v1", "admin", "question-feedback", "stats"]));

    expect(String(fetchMock.mock.calls[0][0])).toContain("/api/v1/admin/question-feedback/stats");
    expect((await res.json()).data.total).toBe(37);
  });

  it("sends resolve and delete to Laravel", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { success: true, data: { ...realReport, status: "resolved" } }));

    const patch = new NextRequest("http://localhost:3000/api/v1/admin/question-feedback/412", {
      method: "PATCH",
      headers: { "content-type": "application/json", authorization: TOKEN },
      body: JSON.stringify({ status: "resolved" }),
    });
    const patchRes = await PATCH(patch, params(["v1", "admin", "question-feedback", "412"]));
    const [patchUrl, patchInit] = fetchMock.mock.calls[0];
    expect(String(patchUrl)).toContain("/api/v1/admin/question-feedback/412");
    expect(patchInit.method).toBe("PATCH");
    expect(JSON.parse(patchInit.body)).toEqual({ status: "resolved" });
    expect(patchRes.status).toBe(200);

    fetchMock.mockClear();
    fetchMock.mockResolvedValue(jsonResponse(200, { success: true, data: null }));
    const del = new NextRequest("http://localhost:3000/api/v1/admin/question-feedback/412", {
      method: "DELETE",
      headers: { authorization: TOKEN },
    });
    await DELETE(del, params(["v1", "admin", "question-feedback", "412"]));
    const [delUrl, delInit] = fetchMock.mock.calls[0];
    expect(String(delUrl)).toContain("/api/v1/admin/question-feedback/412");
    expect(delInit.method).toBe("DELETE");
  });

  it("passes a backend refusal straight back instead of showing made-up reports", async () => {
    fetchMock.mockResolvedValue(jsonResponse(403, { message: "Forbidden" }));

    const req = new NextRequest("http://localhost:3000/api/v1/admin/question-feedback?status=pending", {
      headers: { authorization: TOKEN },
    });
    const res = await GET(req, params(["v1", "admin", "question-feedback"]));

    expect(res.status).toBe(403);
  });
});
