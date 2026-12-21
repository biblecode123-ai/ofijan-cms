// @vitest-environment jsdom
//
// Admin > Ads > Campaigns: server-side filters, sorting and pagination against
// a mocked campaigns API.

import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import CampaignsPage from "../page";

const h = vi.hoisted(() => ({
  list: vi.fn(),
  options: vi.fn(),
  search: "status=running",
  row: {
    id: 21,
    campaign_name: "GAT Prep Sponsorship",
    advertiser: { id: 2, company_name: "Dashen Bank" },
    agreement: null,
    campaign_description: null,
    campaign_type: "sponsorship",
    start_at: "2026-12-01T00:00:00Z",
    end_at: "2027-01-31T00:00:00Z",
    campaign_status: "running",
    effective_status: "running",
    priority: 70,
    delivery_mode: "even",
    placements: [
      { placement_key: "gat_banner", channel: "website" },
      { placement_key: "gat_banner", channel: "android" },
    ],
    targeting: [],
    stats: { served: 5000, impressions: 4321, clicks: 43, ctr: 1 },
    is_legacy: false,
    legacy_ad_id: null,
  },
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(h.search),
  useRouter: () => ({ push: vi.fn(), back: vi.fn(), replace: vi.fn() }),
}));

vi.mock("@/lib/ads-system/api", () => ({
  campaignsApi: { list: h.list },
  advertisersApi: { options: h.options },
}));

beforeEach(() => {
  h.list.mockResolvedValue({ data: [h.row], pagination: { current_page: 1, per_page: 20, total: 41, total_pages: 3 } });
  h.options.mockResolvedValue([{ id: 2, company_name: "Dashen Bank", status: "active" }]);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Campaigns list", () => {
  it("applies the status from the URL and renders rows", async () => {
    render(<CampaignsPage />);
    expect(await screen.findByRole("link", { name: "GAT Prep Sponsorship" })).toHaveAttribute("href", "/admin/ads/campaigns/21");
    expect(h.list).toHaveBeenCalledWith(expect.objectContaining({ status: "running", page: 1, sort: "created_at", direction: "desc" }));
    expect(screen.getByText("Dashen Bank", { selector: "td" })).toBeInTheDocument();
    expect(screen.getByText("4,321")).toBeInTheDocument();
    expect(screen.getByText("Website, Android")).toBeInTheDocument();
    expect(screen.getByText("41")).toBeInTheDocument();
  });

  it("sorts on the server when a column header is clicked", async () => {
    render(<CampaignsPage />);
    await screen.findByRole("link", { name: "GAT Prep Sponsorship" });
    fireEvent.click(screen.getByRole("button", { name: /^campaign/i }));
    await waitFor(() => expect(h.list).toHaveBeenLastCalledWith(expect.objectContaining({ sort: "campaign_name", direction: "asc" })));
    fireEvent.click(screen.getByRole("button", { name: /^campaign/i }));
    await waitFor(() => expect(h.list).toHaveBeenLastCalledWith(expect.objectContaining({ sort: "campaign_name", direction: "desc" })));
  });

  it("filters by channel and advertiser and pages through results", async () => {
    render(<CampaignsPage />);
    await screen.findByRole("link", { name: "GAT Prep Sponsorship" });
    fireEvent.change(screen.getByLabelText("Channel"), { target: { value: "android" } });
    await waitFor(() => expect(h.list).toHaveBeenLastCalledWith(expect.objectContaining({ channel: "android", page: 1 })));
    await screen.findByRole("option", { name: "Dashen Bank" });
    fireEvent.change(screen.getByLabelText("Advertiser"), { target: { value: "2" } });
    await waitFor(() => expect(h.list).toHaveBeenLastCalledWith(expect.objectContaining({ advertiser_id: 2 })));
    fireEvent.click(await screen.findByRole("button", { name: "2" }));
    await waitFor(() => expect(h.list).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 })));
  });

  it("shows an empty state", async () => {
    h.list.mockResolvedValue({ data: [], pagination: { current_page: 1, per_page: 20, total: 0, total_pages: 1 } });
    render(<CampaignsPage />);
    expect(await screen.findByText("No campaigns found")).toBeInTheDocument();
  });
});
