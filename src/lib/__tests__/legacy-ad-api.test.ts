// Legacy ads client (adApi in src/lib/api.ts): fixed paths and bodies.
// fetch is stubbed; fetchApi runs its server-side path (no window).

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { adApi, buildAdFormData, buildAdListQuery } from "../api";

const fetchMock = vi.fn();

function ok(body: unknown) {
  return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
}

function lastRequest() {
  const [url, init] = fetchMock.mock.calls[fetchMock.mock.calls.length - 1];
  return { url: String(url), init: init as RequestInit };
}

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => ok({ success: true, data: { id: 5 } }));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("legacy adApi", () => {
  it("toggles through /ads/{id}/toggle-active", async () => {
    await adApi.toggleActive(5);
    const { url, init } = lastRequest();
    expect(url).toMatch(/\/api\/v1\/ads\/5\/toggle-active$/);
    expect(init.method).toBe("POST");
  });

  it("updates with media as POST multipart with _method=PUT and 1/0 booleans", async () => {
    const file = new File(["x"], "a.png", { type: "image/png" });
    await adApi.update(5, { title: "T", is_active: true, is_slideshow: false, media: [file], media_to_delete: [11, 12] });
    const { url, init } = lastRequest();
    expect(url).toMatch(/\/api\/v1\/ads\/5$/);
    expect(init.method).toBe("POST");
    const fd = init.body as FormData;
    expect(fd).toBeInstanceOf(FormData);
    expect(fd.get("_method")).toBe("PUT");
    expect(fd.get("is_active")).toBe("1");
    expect(fd.get("is_slideshow")).toBe("0");
    expect(fd.getAll("media[]")).toHaveLength(1);
    expect(fd.getAll("media_to_delete[]")).toEqual(["11", "12"]);
    // The browser sets the multipart boundary; no JSON content type.
    expect((init.headers as Record<string, string>)["Content-Type"]).toBeUndefined();
  });

  it("updates without media as a JSON PUT", async () => {
    await adApi.update(5, { title: "T", is_active: false, media: [], media_to_delete: [] });
    const { init } = lastRequest();
    expect(init.method).toBe("PUT");
    expect(JSON.parse(init.body as string)).toEqual({ title: "T", is_active: false });
  });

  it("lists a page with filters and keeps the pagination meta", async () => {
    fetchMock.mockImplementation(async () =>
      ok({
        success: true,
        data: [{ id: 1 }, { id: 2 }],
        meta: { pagination: { current_page: 2, per_page: 10, total: 12, total_pages: 2 } },
      }),
    );
    const res = await adApi.list({ page: 2, search: "promo", placement: "sidebar", ad_type: "", status: "active" });
    expect(lastRequest().url).toMatch(/\/ads\?page=2&per_page=10&search=promo&placement=sidebar&status=active$/);
    expect(res.data).toHaveLength(2);
    expect(res.pagination).toEqual({ current_page: 2, per_page: 10, total: 12, total_pages: 2 });
  });

  it("reads statistics from /ads/statistics", async () => {
    fetchMock.mockImplementation(async () => ok({ success: true, data: { total_ads: 3, active_ads: 2, expired_ads: 1 } }));
    const stats = await adApi.getStatistics();
    expect(lastRequest().url).toMatch(/\/ads\/statistics$/);
    expect(stats.total_ads).toBe(3);
  });

  it("does not swallow delete errors", async () => {
    fetchMock.mockImplementation(async () => new Response(JSON.stringify({ message: "Forbidden" }), { status: 403, headers: { "content-type": "application/json" } }));
    await expect(adApi.delete(5)).rejects.toThrow("Forbidden");
  });

  it("builds query strings and form data", () => {
    expect(buildAdListQuery()).toBe("page=1&per_page=10");
    const fd = buildAdFormData({ a: true, n: null, s: "x" });
    expect(fd.get("a")).toBe("1");
    expect(fd.has("n")).toBe(false);
    expect(fd.has("_method")).toBe(false);
  });
});
