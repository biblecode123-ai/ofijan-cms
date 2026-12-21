// @vitest-environment jsdom
//
// Admin > Title sponsor > one sponsorship: shows its state, what blocks
// publishing, the page settings with a live preview, and runs publish,
// discard and deactivate against a mocked API. Internal notes stay in the
// admin form only.

import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup, within } from "@testing-library/react";

if (typeof (globalThis as any).ResizeObserver === "undefined") {
  (globalThis as any).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

const h = vi.hoisted(() => ({
  get: vi.fn(),
  settings: vi.fn(),
  publish: vi.fn(),
  discard: vi.fn(),
  deactivate: vi.fn(),
  savePlacements: vi.fn(),
  checkDates: vi.fn(),
  analytics: vi.fn(),
  auditList: vi.fn(),
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "7" }),
  useRouter: () => ({ push: h.push, back: vi.fn() }),
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock("@/lib/ads-system/title-sponsor", async (orig) => {
  const real = await orig<typeof import("@/lib/ads-system/title-sponsor")>();
  return {
    ...real,
    titleSponsorsApi: {
      get: h.get,
      settings: h.settings,
      publish: h.publish,
      discardChanges: h.discard,
      deactivate: h.deactivate,
      savePlacements: h.savePlacements,
      checkDates: h.checkDates,
      analytics: h.analytics,
    },
  };
});

vi.mock("@/lib/ads-system/api", async (orig) => ({
  ...(await orig<typeof import("@/lib/ads-system/api")>()),
  advertisersApi: { options: vi.fn().mockResolvedValue([{ id: 4, company_name: "Abyssinia Bank", status: "active", logo_url: null, website_url: null }]) },
  agreementsApi: { forAdvertiser: vi.fn().mockResolvedValue([]) },
  auditLogsApi: { list: h.auditList },
}));

import TitleSponsorDetailPage from "../[id]/page";

const placements = [
  { page_key: "home", page_name: "Homepage", path: "/", position: "Below the hero section", is_enabled: true, variant: "homepage", display_message: null, show_cta: true },
  { page_key: "gat", page_name: "GAT", path: "/exams/gat", position: "Below the introduction", is_enabled: false, variant: "landing", display_message: null, show_cta: false },
];

const preview = {
  id: 7,
  label: "Official Title Sponsor",
  sponsor_name: "Abyssinia Bank",
  description: null,
  partnership_statement: "Proud to support Ethiopian graduates.",
  website_url: "https://example.com",
  cta: { text: "Learn more", url: "https://example.com/learn" },
  logo: { url: "https://cdn.example.com/logo.png", width: 600, height: 200 },
  logo_dark: null,
  logo_alt: "Abyssinia Bank logo",
  start_date: "2026-01-01",
  end_date: "2026-12-31",
  ends_at: "2026-12-31T20:59:59Z",
  placements: {
    home: { enabled: true, variant: "homepage", message: "Proud to support Ethiopian graduates.", show_cta: true },
    gat: { enabled: false, variant: "landing", message: "Proud to support Ethiopian graduates.", show_cta: false },
  },
};

function detail(overrides: Record<string, unknown> = {}) {
  return {
    id: 7,
    advertiser: { id: 4, company_name: "Abyssinia Bank" },
    advertiser_id: 4,
    agreement: null,
    agreement_id: null,
    sponsor_name: "Abyssinia Bank",
    description: null,
    partnership_statement: "Proud to support Ethiopian graduates.",
    website_url: "https://example.com",
    cta_text: "Learn more",
    cta_url: "https://example.com/learn",
    logo_url: "https://cdn.example.com/logo.png",
    logo_width: 600,
    logo_height: 200,
    logo_dark_url: null,
    logo_dark_width: null,
    logo_dark_height: null,
    logo_alt: null,
    start_date: "2026-01-01",
    end_date: "2026-12-31",
    internal_notes: "Paid in full on Dec 1",
    status: "draft",
    publication_status: "draft",
    has_unpublished_changes: false,
    published_start_date: null,
    published_end_date: null,
    published_at: null,
    published_by: null,
    publish_count: 0,
    deactivated_at: null,
    deactivated_by: null,
    deactivation_reason: null,
    created_at: "2026-12-21T10:00:00Z",
    updated_at: "2026-12-21T10:00:00Z",
    placements,
    preview,
    published: null,
    conflicts: [],
    publish_problems: {},
    ...overrides,
  };
}

beforeEach(() => {
  h.settings.mockResolvedValue({
    pages: [],
    variants: ["homepage", "landing", "compact"],
    timezone: "Africa/Addis_Ababa",
    today: "2026-12-21",
    allow_overlap: false,
    logo: { max_kb: 2048, min_width: 120, min_height: 40, max_width: 4000, max_height: 4000, mimes: ["image/png"] },
    current: null,
  });
  h.checkDates.mockResolvedValue({ ok: true, conflicts: [] });
  h.auditList.mockResolvedValue({ data: [], pagination: { current_page: 1, per_page: 20, total: 0, total_pages: 1 } });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Title sponsor detail", () => {
  it("shows what blocks publishing and the date clash", async () => {
    h.get.mockResolvedValue(
      detail({
        publish_problems: { logo: ["Upload the sponsor's logo."] },
        conflicts: [{ id: 2, sponsor_name: "Other", start_date: "2026-06-01", end_date: "2027-05-31", message: "Other is already the title sponsor from Jun 1, 2026 to May 31, 2027." }],
      }),
    );
    render(<TitleSponsorDetailPage />);
    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText("Upload the sponsor's logo.")).toBeInTheDocument();
    expect(within(alert).getByText(/already the title sponsor/)).toBeInTheDocument();
  });

  it("publishes after confirming and shows the new state", async () => {
    h.get.mockResolvedValue(detail());
    h.publish.mockResolvedValue(
      detail({ status: "active", publication_status: "published", published_at: "2026-12-21T11:00:00Z", publish_count: 1, published: preview }),
    );
    render(<TitleSponsorDetailPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Publish" }));
    expect(await screen.findByText(/Showing on Homepage\./)).toBeInTheDocument();
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Publish" }));
    await waitFor(() => expect(h.publish).toHaveBeenCalledWith(7));
    expect(await screen.findByText("Published and showing on the website now.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Deactivate/ })).toBeInTheDocument();
  });

  it("offers discard when saved changes aren't published, and deactivates with a reason", async () => {
    h.get.mockResolvedValue(
      detail({ status: "active", publication_status: "published", has_unpublished_changes: true, published_at: "2026-12-20T11:00:00Z", published: preview }),
    );
    h.discard.mockResolvedValue(detail({ status: "active", publication_status: "published", published_at: "2026-12-20T11:00:00Z", published: preview }));
    h.deactivate.mockResolvedValue(detail({ status: "inactive", publication_status: "inactive", published_at: "2026-12-20T11:00:00Z", deactivation_reason: "Contract ended" }));
    render(<TitleSponsorDetailPage />);

    expect(await screen.findByText(/saved changes that the website doesn/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Discard changes/ }));
    await waitFor(() => expect(h.discard).toHaveBeenCalledWith(7));

    fireEvent.click(await screen.findByRole("button", { name: /Deactivate/ }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "Contract ended" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Deactivate" }));
    await waitFor(() => expect(h.deactivate).toHaveBeenCalledWith(7, "Contract ended"));
    expect(await screen.findByText("Turned off. It no longer shows.")).toBeInTheDocument();
  });

  it("previews a page with its saved settings and saves page changes", async () => {
    h.get.mockResolvedValue(detail());
    h.savePlacements.mockResolvedValue(detail());
    render(<TitleSponsorDetailPage />);
    // Radix tabs switch on mouse down.
    const pagesTab = await screen.findByRole("tab", { name: "Pages" });
    fireEvent.mouseDown(pagesTab);
    fireEvent.click(pagesTab);

    const previews = await screen.findAllByRole("button", { name: /Preview/ });
    fireEvent.click(previews[0]);
    const card = await screen.findByRole("complementary", { name: "Official Title Sponsor" });
    expect(within(card).getByText("Official Title Sponsor")).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: /Learn more/ })).toHaveAttribute("rel", "sponsored noopener noreferrer");
    expect(within(card).getByRole("img", { name: "Abyssinia Bank logo" })).toBeInTheDocument();
    expect(card.textContent).not.toContain("Paid in full");

    const save = screen.getByRole("button", { name: "Save pages" });
    expect(save).toBeDisabled();
    fireEvent.click(screen.getByRole("switch", { name: "Show on GAT" }));
    expect(save).not.toBeDisabled();
    fireEvent.click(save);
    await waitFor(() => expect(h.savePlacements).toHaveBeenCalled());
    const rows = h.savePlacements.mock.calls[0][1];
    expect(rows.find((r: { page_key: string }) => r.page_key === "gat").is_enabled).toBe(true);
  });
});
