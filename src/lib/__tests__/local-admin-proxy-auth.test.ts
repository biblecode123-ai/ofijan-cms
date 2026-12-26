import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/[...path]/route";

let fetchMock: ReturnType<typeof vi.fn>;

const params = {
  params: Promise.resolve({ path: ["v1", "admin", "question-review", "batches"] }),
};

const telegramCampaignParams = {
  params: Promise.resolve({ path: ["v1", "telegram-campaigns"] }),
};

function telegramCampaignRequest(token = "opaque-sanctum-token") {
  return new NextRequest("http://localhost:3000/api/v1/telegram-campaigns", {
    method: "GET",
    headers: { authorization: \`Bearer \${token}\` },
  });
}

function request(token = "opaque-sanctum-token") {
  return new NextRequest("http://localhost:3000/api/v1/admin/question-review/batches", {
    method: "GET",
    headers: { authorization: \`Bearer \${token}\` },
  });
}

function backendUserResponse(role: string, status = 200) {
  return new Response(JSON.stringify({ data: { id: 42, role_slug: role } }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("CMS-local admin route authorization", () => {
  it("denies a Sanctum student token before the local question-review handler runs", async () => {
    fetchMock.mockResolvedValueOnce(backendUserResponse("student"));

    const response = await GET(request(), params);

    expect(response.status).toBe(403);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/api\/v1\/user$/);
  });

  it("denies a Sanctum teacher token on admin-only question-review routes", async () => {
    fetchMock.mockResolvedValueOnce(backendUserResponse("teacher"));

    const response = await GET(request(), params);

    expect(response.status).toBe(403);
  });

  it("allows an administrator after Laravel confirms the role", async () => {
    fetchMock.mockResolvedValueOnce(backendUserResponse("admin"));

    const response = await GET(request(), params);

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fails closed when Laravel cannot verify the token", async () => {
    fetchMock.mockResolvedValueOnce(new Response("unavailable", { status: 503 }));

    const response = await GET(request(), params);

    expect(response.status).toBe(503);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("denies a student Sanctum token before the local Telegram campaign store is read", async () => {
    fetchMock.mockResolvedValueOnce(backendUserResponse("student"));

    const response = await GET(telegramCampaignRequest(), telegramCampaignParams);

    expect(response.status).toBe(403);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/api\/v1\/user$/);
  });
});
