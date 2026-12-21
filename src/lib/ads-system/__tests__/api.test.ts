// @vitest-environment jsdom
//
// Ads admin API client: paths, methods and request bodies (FormData with
// _method=PUT for multipart updates, booleans as 1/0) against a mocked fetchApi.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const h = vi.hoisted(() => ({ fetchApi: vi.fn() }));

vi.mock("@/lib/api", () => ({
  fetchApi: h.fetchApi,
  getToken: () => "test-token",
}));

import {
  advertisersApi,
  agreementsApi,
  analyticsApi,
  auditLogsApi,
  buildQuery,
  campaignsApi,
  creativesApi,
  downloadFile,
  placementsApi,
  toFormData,
  toPaginated,
} from "../api";

function lastCall() {
  const [endpoint, options] = h.fetchApi.mock.calls[h.fetchApi.mock.calls.length - 1];
  return { endpoint: endpoint as string, options: (options ?? {}) as RequestInit };
}

beforeEach(() => {
  h.fetchApi.mockResolvedValue({ id: 1 });
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("helpers", () => {
  it("buildQuery leaves out empty values and turns booleans into 1/0", () => {
    expect(buildQuery({ search: "  ", status: "", page: 2, x: undefined, y: null, flag: true })).toBe("?page=2&flag=1");
    expect(buildQuery({})).toBe("");
  });

  it("toFormData sends booleans as 1/0, arrays as key[] and skips null", () => {
    const file = new File(["x"], "logo.png", { type: "image/png" });
    const fd = toFormData({ a: true, b: false, list: ["website", "android"], none: null, logo: file, name: "" }, "PUT");
    expect(fd.get("_method")).toBe("PUT");
    expect(fd.get("a")).toBe("1");
    expect(fd.get("b")).toBe("0");
    expect(fd.getAll("list[]")).toEqual(["website", "android"]);
    expect(fd.has("none")).toBe(false);
    expect(fd.get("logo")).toBeInstanceOf(File);
    expect(fd.get("name")).toBe("");
  });

  it("toPaginated reads meta.pagination and falls back for plain arrays", () => {
    const page = toPaginated<{ id: number }>({
      success: true,
      data: [{ id: 1 }],
      meta: { pagination: { current_page: 2, per_page: 10, total: 11, total_pages: 2 } },
    });
    expect(page.data).toEqual([{ id: 1 }]);
    expect(page.pagination).toEqual({ current_page: 2, per_page: 10, total: 11, total_pages: 2 });
    expect(toPaginated([{ id: 3 }]).pagination).toMatchObject({ current_page: 1, total: 1, total_pages: 1 });
  });
});

describe("advertisers", () => {
  it("lists with filters and server pagination", async () => {
    h.fetchApi.mockResolvedValueOnce({ data: [], meta: { pagination: { current_page: 1, per_page: 20, total: 0, total_pages: 1 } } });
    await advertisersApi.list({ search: "bank", status: "active", page: 3 });
    expect(lastCall().endpoint).toBe("/admin/advertisers?per_page=20&search=bank&status=active&page=3");
  });

  it("creates with multipart POST and updates with POST + _method=PUT", async () => {
    const logo = new File(["x"], "logo.png", { type: "image/png" });
    await advertisersApi.create({ company_name: "Acme", logo });
    let call = lastCall();
    expect(call.endpoint).toBe("/admin/advertisers");
    expect(call.options.method).toBe("POST");
    expect(call.options.body).toBeInstanceOf(FormData);
    expect((call.options.body as FormData).get("company_name")).toBe("Acme");
    expect((call.options.body as FormData).has("_method")).toBe(false);
    expect(call.options.headers).toBeUndefined();

    await advertisersApi.update(7, { company_name: "Acme Ltd" });
    call = lastCall();
    expect(call.endpoint).toBe("/admin/advertisers/7");
    expect(call.options.method).toBe("POST");
    expect((call.options.body as FormData).get("_method")).toBe("PUT");
  });

  it("archives and restores", async () => {
    await advertisersApi.archive(4);
    expect(lastCall()).toMatchObject({ endpoint: "/admin/advertisers/4/archive", options: { method: "POST" } });
    await advertisersApi.restore(4);
    expect(lastCall()).toMatchObject({ endpoint: "/admin/advertisers/4/restore", options: { method: "POST" } });
  });
});

describe("agreements and payments", () => {
  it("sends JSON for create/update and the status change body", async () => {
    await agreementsApi.create({
      advertiser_id: 1,
      title: "Q1",
      total_amount: 1000,
      start_date: "2027-01-01",
      end_date: "2027-03-31",
      channels: ["website"],
      allow_exclusive: true,
    });
    let call = lastCall();
    expect(call.endpoint).toBe("/admin/ad-agreements");
    expect(call.options.method).toBe("POST");
    expect(JSON.parse(call.options.body as string)).toMatchObject({ channels: ["website"], allow_exclusive: true });

    await agreementsApi.setStatus(9, "cancelled", "Client withdrew");
    call = lastCall();
    expect(call.endpoint).toBe("/admin/ad-agreements/9/status");
    expect(JSON.parse(call.options.body as string)).toEqual({ status: "cancelled", reason: "Client withdrew" });

    await agreementsApi.approve(9);
    expect(lastCall()).toMatchObject({ endpoint: "/admin/ad-agreements/9/approve", options: { method: "POST" } });
  });

  it("uploads a contract and records a payment with a receipt as multipart", async () => {
    const contract = new File(["pdf"], "contract.pdf", { type: "application/pdf" });
    await agreementsApi.uploadContract(3, contract);
    let call = lastCall();
    expect(call.endpoint).toBe("/admin/ad-agreements/3/contract");
    expect((call.options.body as FormData).get("contract")).toBeInstanceOf(File);

    const receipt = new File(["img"], "r.jpg", { type: "image/jpeg" });
    await agreementsApi.recordPayment(3, { amount_paid: 500, payment_date: "2027-01-05", currency: "ETB", receipt });
    call = lastCall();
    expect(call.endpoint).toBe("/admin/ad-agreements/3/payments");
    expect(call.options.method).toBe("POST");
    const fd = call.options.body as FormData;
    expect(fd.get("amount_paid")).toBe("500");
    expect(fd.get("receipt")).toBeInstanceOf(File);
  });
});

describe("campaigns", () => {
  it("lists with filters and sorting", async () => {
    h.fetchApi.mockResolvedValueOnce([]);
    await campaignsApi.list({ status: "running", channel: "android", sort: "end_at", direction: "asc", page: 2, advertiser_id: "" });
    expect(lastCall().endpoint).toBe("/admin/ad-campaigns?per_page=20&status=running&channel=android&sort=end_at&direction=asc&page=2");
  });

  it("uses the action endpoints with their bodies", async () => {
    await campaignsApi.approve(5, "Paying on delivery");
    expect(lastCall().endpoint).toBe("/admin/ad-campaigns/5/approve");
    expect(JSON.parse(lastCall().options.body as string)).toEqual({ payment_override_reason: "Paying on delivery" });

    await campaignsApi.approve(5);
    expect(JSON.parse(lastCall().options.body as string)).toEqual({});

    await campaignsApi.reject(5, "Wrong logo");
    expect(lastCall().endpoint).toBe("/admin/ad-campaigns/5/reject");
    expect(JSON.parse(lastCall().options.body as string)).toEqual({ reason: "Wrong logo" });

    for (const action of ["submit", "activate", "pause", "resume", "complete"] as const) {
      await campaignsApi[action](5);
      expect(lastCall()).toMatchObject({ endpoint: `/admin/ad-campaigns/5/${action}`, options: { method: "POST" } });
    }

    await campaignsApi.eligibility(5);
    expect(lastCall().endpoint).toBe("/admin/ad-campaigns/5/eligibility");
  });

  it("uploads creatives to the campaign as multipart", async () => {
    const media = new File(["img"], "banner.png", { type: "image/png" });
    await campaignsApi.addCreative(5, { title: "Banner", media_type: "image", media, click_url: "https://example.com" });
    const call = lastCall();
    expect(call.endpoint).toBe("/admin/ad-campaigns/5/creatives");
    expect(call.options.method).toBe("POST");
    expect((call.options.body as FormData).get("media")).toBeInstanceOf(File);
  });
});

describe("creatives, placements, analytics, audit", () => {
  it("reviews, replaces and updates creatives", async () => {
    await creativesApi.approve(2, "Looks good");
    expect(lastCall().endpoint).toBe("/admin/ad-creatives/2/approve");
    expect(JSON.parse(lastCall().options.body as string)).toEqual({ notes: "Looks good" });

    await creativesApi.reject(2, "Too small");
    expect(JSON.parse(lastCall().options.body as string)).toEqual({ notes: "Too small" });

    const media = new File(["img"], "b.png", { type: "image/png" });
    await creativesApi.replace(2, { title: "New", media_type: "image", media });
    expect(lastCall().endpoint).toBe("/admin/ad-creatives/2/replace");
    expect((lastCall().options.body as FormData).has("_method")).toBe(false);

    await creativesApi.update(2, { title: "Renamed" });
    expect(lastCall().endpoint).toBe("/admin/ad-creatives/2");
    expect((lastCall().options.body as FormData).get("_method")).toBe("PUT");

    h.fetchApi.mockResolvedValueOnce([]);
    await creativesApi.list({ status: "pending_review" });
    expect(lastCall().endpoint).toBe("/admin/ad-creatives?status=pending_review");
  });

  it("updates a placement with a JSON PUT", async () => {
    await placementsApi.update(3, { is_active: false });
    expect(lastCall()).toMatchObject({ endpoint: "/admin/ad-placements/3", options: { method: "PUT" } });
    expect(JSON.parse(lastCall().options.body as string)).toEqual({ is_active: false });
  });

  it("builds analytics and audit log paths", async () => {
    await analyticsApi.dashboard({ from: "2026-12-01", to: "2026-12-21" });
    expect(lastCall().endpoint).toBe("/admin/ad-analytics/dashboard?from=2026-12-01&to=2026-12-21");
    await analyticsApi.campaign(8, { from: "2026-12-01", to: "2026-12-21" });
    expect(lastCall().endpoint).toBe("/admin/ad-analytics/campaigns/8?from=2026-12-01&to=2026-12-21");
    expect(analyticsApi.exportPath({ scope: "campaign", campaign_id: 8 })).toBe("/admin/ad-analytics/export?scope=campaign&campaign_id=8");
    h.fetchApi.mockResolvedValueOnce([]);
    await auditLogsApi.list({ entity_type: "campaign", entity_id: 8, page: 1 });
    expect(lastCall().endpoint).toBe("/admin/ad-audit-logs?entity_type=campaign&entity_id=8&page=1");
  });

  it("downloads files with the login token and the server's file name", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("a,b\n1,2\n", {
        status: 200,
        headers: { "content-type": "text/csv", "content-disposition": 'attachment; filename="report-1.csv"' },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const createObjectURL = vi.fn(() => "blob:report");
    (URL as any).createObjectURL = createObjectURL;
    (URL as any).revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);

    await downloadFile("/admin/ad-analytics/export?scope=campaigns", "fallback.csv");

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/admin/ad-analytics/export?scope=campaigns",
      expect.objectContaining({ headers: expect.objectContaining({ Authorization: "Bearer test-token" }) }),
    );
    expect(createObjectURL).toHaveBeenCalled();
    expect(click).toHaveBeenCalled();
    click.mockRestore();
  });

  it("surfaces the server message when a download fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: "No contract uploaded." }), { status: 404 })),
    );
    await expect(agreementsApi.downloadContract(4)).rejects.toThrow("No contract uploaded.");
  });
});
