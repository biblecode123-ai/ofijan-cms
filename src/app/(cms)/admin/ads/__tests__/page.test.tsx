// @vitest-environment jsdom
//
// Admin > Ads dashboard: loads /admin/ad-analytics/dashboard for the last 30
// days (mocked), shows the placement board, totals, pending approvals and
// tables, downloads the CSV report and shows a clear error with a retry.

import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { ApiError } from "@/lib/api";
import AdsDashboardPage from "../page";

if (typeof (globalThis as any).ResizeObserver === "undefined") {
  (globalThis as any).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

const h = vi.hoisted(() => ({
  dashboard: vi.fn(),
  exportCsv: vi.fn(),
  placements: vi.fn(),
  campaigns: vi.fn(),
  legacy: vi.fn(),
  data: {
    totals: {
      advertisers: 4,
      active_agreements: 3,
      active_campaigns: 2,
      scheduled_campaigns: 1,
      pending_approvals: { campaigns: 2, creatives: 5, agreements: 1 },
      served: 12000,
      impressions: 10500,
      clicks: 210,
      dismissals: 30,
      ctr: 2,
    },
    ending_soon: [
      { id: 11, campaign_name: "Exit Exam Week", campaign_status: "running", advertiser: { id: 1, company_name: "Abyssinia Bank" }, end_at: "2026-12-24T00:00:00Z" },
    ],
    by_advertiser: [{ advertiser_id: 1, company_name: "Abyssinia Bank", impressions: 9000, clicks: 180, ctr: 2 }],
    by_channel: [{ channel: "website", served: 11000, impressions: 10000, clicks: 200, ctr: 2 }],
    by_placement: [{ placement_key: "exit_exam_banner", placement_name: "Exit exam banner", impressions: 10000, clicks: 200, ctr: 2 }],
    daily: [{ date: "2026-12-20", served: 500, impressions: 450, clicks: 9 }],
    legacy: { impressions: 120 },
  },
}));

vi.mock("@/lib/ads-system/api", () => ({
  analyticsApi: { dashboard: h.dashboard, exportCsv: h.exportCsv },
  placementsApi: { list: h.placements },
  campaignsApi: { list: h.campaigns },
}));

vi.mock("@/lib/api", async (orig) => ({
  ...(await orig<typeof import("@/lib/api")>()),
  adApi: { list: h.legacy },
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

beforeEach(() => {
  h.dashboard.mockResolvedValue(h.data);
  h.exportCsv.mockResolvedValue(undefined);
  h.placements.mockResolvedValue([
    { id: 1, placement_key: "exit_exam_banner", placement_name: "Exit exam banner", aspect_ratio: "8:1", is_active: true, legacy_placement: null },
    { id: 2, placement_key: "homepage_top", placement_name: "Homepage top", aspect_ratio: "8:1", is_active: true, legacy_placement: null },
  ]);
  h.campaigns.mockResolvedValue({
    data: [
      {
        id: 11,
        campaign_name: "Exit Exam Week",
        campaign_status: "running",
        advertiser: { id: 1, company_name: "Abyssinia Bank" },
        placements: [{ placement_key: "exit_exam_banner", channel: "website" }],
      },
    ],
    pagination: { current_page: 1, per_page: 100, total: 1, total_pages: 1 },
  });
  h.legacy.mockResolvedValue({ data: [] });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Ads dashboard", () => {
  it("loads the last 30 days and shows totals, approvals and tables", async () => {
    render(<AdsDashboardPage />);
    expect(await screen.findByText("10,500")).toBeInTheDocument();
    const range = h.dashboard.mock.calls[0][0];
    expect(range.from).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(range.to).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const days = (new Date(range.to).getTime() - new Date(range.from).getTime()) / 86400000;
    expect(days).toBe(29);

    expect(screen.getAllByText("2.00%").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: /5\s*creatives to review/i })).toHaveAttribute("href", "/admin/ads/creatives");
    const pendingLinks = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(pendingLinks).toContain("/admin/ads/campaigns?status=pending_approval");
    expect(screen.getByRole("link", { name: "Exit Exam Week" })).toHaveAttribute("href", "/admin/ads/campaigns/11");
    expect(screen.getAllByRole("link", { name: "Abyssinia Bank" })[0]).toHaveAttribute("href", "/admin/ads/advertisers/1");
  });

  it("draws the placement board with who is on air and what is open", async () => {
    render(<AdsDashboardPage />);
    const slot = await screen.findByRole("link", { name: /Exit exam banner: On air, Abyssinia Bank, Exit Exam Week/ });
    expect(slot).toHaveAttribute("href", "/admin/ads/campaigns/11");
    expect(screen.getByText("Open to sell")).toBeInTheDocument();
    expect(screen.getByText(/On air in/)).toHaveTextContent("On air in 1 of 2 slots, 1 open to sell.");
  });

  it("exports the campaigns CSV for the chosen range", async () => {
    render(<AdsDashboardPage />);
    await screen.findByText("10,500");
    fireEvent.click(screen.getByRole("button", { name: /download report/i }));
    await waitFor(() => expect(h.exportCsv).toHaveBeenCalledWith(expect.objectContaining({ scope: "campaigns" })));
  });

  it("reloads when the date range changes", async () => {
    render(<AdsDashboardPage />);
    await screen.findByText("10,500");
    fireEvent.click(screen.getByRole("button", { name: "7 days" }));
    await waitFor(() => expect(h.dashboard.mock.calls.length).toBeGreaterThanOrEqual(2));
  });

  it("explains a missing backend endpoint and offers a retry", async () => {
    h.dashboard.mockRejectedValue(new ApiError("Endpoint does not exist on backend", { status: 404 }));
    render(<AdsDashboardPage />);
    expect(await screen.findByText(/doesn't have the advertising endpoints yet/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    await waitFor(() => expect(h.dashboard.mock.calls.length).toBeGreaterThanOrEqual(2));
  });
});
