// The proxy refuses admin paths that are not on its list. The insights and
// weekly report pages were missing from it, so they could never load.

import { describe, it, expect, vi, afterEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/proxy/backend-role", () => ({
  resolveBackendRole: vi.fn(async () => ({ status: "ok", role: role.current })),
}));
const role = vi.hoisted(() => ({ current: "admin" }));
import { GET, PATCH } from "@/app/api/[...path]/route";

const headers = { Authorization: "Bearer 12|abcdefghijklmnop", "Content-Type": "application/json" };
const answer = () => new Response(JSON.stringify({ success: true, data: {} }), { status: 200, headers: { "content-type": "application/json" } });
const params = (path: string) => ({ params: Promise.resolve({ path: path.split("/") }) });

afterEach(() => {
  vi.unstubAllGlobals();
  role.current = "admin";
});

describe("insights and switches through the proxy", () => {
  it.each(["admin/insights/weekly-reports", "admin/insights/dashboard", "admin/feature-switches"])("lets an admin open %s", async (path) => {
    const fetchMock = vi.fn(async () => answer());
    vi.stubGlobal("fetch", fetchMock);
    const res = await GET(new NextRequest(`https://cms.test/api/${path}`, { headers }), params(path));
    expect(res.status).toBe(200);
    expect(String((fetchMock.mock.calls as unknown[][]).at(-1)?.[0])).toContain(path);
  });

  it("does not let a teacher change a switch", async () => {
    role.current = "teacher";
    const fetchMock = vi.fn(async () => answer());
    vi.stubGlobal("fetch", fetchMock);
    const path = "admin/feature-switches/telegram_sending";
    const res = await PATCH(new NextRequest(`https://cms.test/api/${path}`, { method: "PATCH", headers, body: '{"enabled":false}' }), params(path));
    expect(res.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
