// @vitest-environment jsdom
//
// Title sponsor admin client and helpers: endpoints and bodies (multipart with
// _method=PUT for edits, JSON for pages and actions), logo checks, the
// page-settings change check and the preview rules shared with the website.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const h = vi.hoisted(() => ({ fetchApi: vi.fn() }));

vi.mock("@/lib/api", () => ({
  fetchApi: h.fetchApi,
  getToken: () => "test-token",
}));

import {
  checkLogoDimensions,
  checkLogoFile,
  placementsChanged,
  previewViewFor,
  problemList,
  titleSponsorFormData,
  titleSponsorsApi,
  type TitleSponsorPlacementInput,
  type TitleSponsorPublic,
} from "../title-sponsor";

function lastCall() {
  const [endpoint, options] = h.fetchApi.mock.calls[h.fetchApi.mock.calls.length - 1];
  return { endpoint: endpoint as string, options: (options ?? {}) as RequestInit };
}

beforeEach(() => {
  h.fetchApi.mockResolvedValue({ id: 1 });
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("titleSponsorsApi", () => {
  it("lists with filters and leaves empty ones out", async () => {
    h.fetchApi.mockResolvedValueOnce({ data: [{ id: 3 }], meta: { pagination: { current_page: 1, per_page: 20, total: 1, total_pages: 1 } } });
    const res = await titleSponsorsApi.list({ status: "active", search: "", page: 2 });
    expect(lastCall().endpoint).toBe("/admin/title-sponsors?per_page=20&status=active&page=2");
    expect(res.data).toEqual([{ id: 3 }]);
    expect(res.pagination.total).toBe(1);
  });

  it("creates with multipart and edits with POST + _method=PUT", async () => {
    const logo = new File(["x"], "logo.png", { type: "image/png" });
    await titleSponsorsApi.create({ advertiser_id: 4, sponsor_name: "Abyssinia Bank", start_date: "2027-01-01", end_date: "2027-12-31", logo });
    let call = lastCall();
    expect(call.endpoint).toBe("/admin/title-sponsors");
    expect(call.options.method).toBe("POST");
    let body = call.options.body as FormData;
    expect(body.get("advertiser_id")).toBe("4");
    expect(body.get("logo")).toBeInstanceOf(File);
    expect(body.get("_method")).toBeNull();

    await titleSponsorsApi.update(7, { cta_url: "", agreement_id: null, remove_logo_dark: true });
    call = lastCall();
    expect(call.endpoint).toBe("/admin/title-sponsors/7");
    body = call.options.body as FormData;
    expect(body.get("_method")).toBe("PUT");
    expect(body.get("cta_url")).toBe("");
    expect(body.get("agreement_id")).toBe("");
    expect(body.get("remove_logo_dark")).toBe("1");
    expect(body.get("logo")).toBeNull();
  });

  it("saves page settings and runs the actions", async () => {
    const rows: TitleSponsorPlacementInput[] = [
      { page_key: "home", is_enabled: true, variant: "homepage", display_message: null, show_cta: true },
    ];
    await titleSponsorsApi.savePlacements(7, rows);
    expect(lastCall()).toEqual({
      endpoint: "/admin/title-sponsors/7/placements",
      options: { method: "PUT", body: JSON.stringify({ placements: rows }) },
    });

    await titleSponsorsApi.publish(7);
    expect(lastCall().endpoint).toBe("/admin/title-sponsors/7/publish");
    await titleSponsorsApi.deactivate(7, "Contract ended");
    expect(lastCall().options.body).toBe(JSON.stringify({ reason: "Contract ended" }));
    await titleSponsorsApi.discardChanges(7);
    expect(lastCall().endpoint).toBe("/admin/title-sponsors/7/discard-changes");
    await titleSponsorsApi.remove(7);
    expect(lastCall().options.method).toBe("DELETE");
    await titleSponsorsApi.checkDates("2027-01-01", "2027-12-31", 7);
    expect(lastCall().endpoint).toBe("/admin/title-sponsors/check-dates?start_date=2027-01-01&end_date=2027-12-31&except_id=7");
    await titleSponsorsApi.analytics(7, { from: "2027-01-01", to: "2027-01-31" });
    expect(lastCall().endpoint).toBe("/admin/title-sponsors/7/analytics?from=2027-01-01&to=2027-01-31");
  });

  it("never sends files it wasn't given", () => {
    const fd = titleSponsorFormData({ sponsor_name: "X", logo: null, logo_dark: null });
    expect(fd.get("logo")).toBeNull();
    expect(fd.get("logo_dark")).toBeNull();
  });
});

describe("logo checks", () => {
  it("rejects the wrong type and files that are too big", () => {
    expect(checkLogoFile({ type: "image/gif", size: 10 })).toMatch(/PNG, JPG or WEBP/);
    expect(checkLogoFile({ type: "image/png", size: 3 * 1024 * 1024 })).toMatch(/2 MB or smaller/);
    expect(checkLogoFile({ type: "image/webp", size: 1000 })).toBeNull();
  });

  it("checks the pixel size", () => {
    expect(checkLogoDimensions(100, 30)).toMatch(/too small/);
    expect(checkLogoDimensions(5000, 400)).toMatch(/too large/);
    expect(checkLogoDimensions(600, 200)).toBeNull();
  });
});

describe("helpers", () => {
  it("spots changed page settings, ignoring order and blank messages", () => {
    const a: TitleSponsorPlacementInput[] = [
      { page_key: "home", is_enabled: true, variant: "homepage", display_message: null, show_cta: true },
      { page_key: "gat", is_enabled: false, variant: "landing", display_message: "", show_cta: false },
    ];
    expect(placementsChanged(a, [...a].reverse())).toBe(false);
    expect(placementsChanged(a, [{ ...a[0], variant: "compact" }, a[1]])).toBe(true);
  });

  it("lists publish problems as plain lines", () => {
    expect(problemList({ logo: ["Upload the logo."], placements: ["Turn on at least one page."] })).toEqual([
      "Upload the logo.",
      "Turn on at least one page.",
    ]);
    expect(problemList(undefined)).toEqual([]);
  });

  it("builds the preview with the website's rules", () => {
    const payload: TitleSponsorPublic = {
      id: 1,
      label: "Official Title Sponsor",
      sponsor_name: "Abyssinia Bank",
      description: null,
      partnership_statement: "Proud to support Ethiopian graduates.",
      website_url: null,
      cta: { text: "Open an account", url: "https://example.com/open" },
      logo: { url: "https://cdn.example.com/logo.png", width: 600, height: 200 },
      logo_dark: null,
      logo_alt: "Abyssinia Bank logo",
      start_date: "2027-01-01",
      end_date: "2027-12-31",
      ends_at: "2027-12-31T20:59:59Z",
      placements: {},
    };
    const withCta = previewViewFor(payload, { variant: "landing", display_message: "", show_cta: true });
    expect(withCta?.message).toBe("Proud to support Ethiopian graduates.");
    expect(withCta?.href).toBe("https://example.com/open");
    expect(withCta?.cta?.text).toBe("Open an account");

    const noCta = previewViewFor(payload, { variant: "compact", display_message: "Good luck!", show_cta: false });
    expect(noCta?.message).toBe("Good luck!");
    expect(noCta?.cta).toBeNull();
    expect(previewViewFor(null, { variant: "landing", display_message: null, show_cta: false })).toBeNull();
  });
});
