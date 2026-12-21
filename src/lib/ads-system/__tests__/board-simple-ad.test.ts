import { describe, expect, it } from "vitest";
import { boardSummary, buildBoard, legacyIsLive, pendingItems } from "../board";
import { emptySimpleAd, simpleAdPayload, validateSimpleAd } from "../simple-ad";
import type { Campaign, Placement } from "../types";

const placement = (key: string, extra: Partial<Placement> = {}) =>
  ({ id: 1, placement_key: key, placement_name: key, aspect_ratio: "8:1", is_active: true, legacy_placement: null, ...extra }) as Placement;

const campaign = (id: number, status: string, keys: string[]) =>
  ({
    id,
    campaign_name: `Campaign ${id}`,
    campaign_status: status,
    advertiser: { id: 9, company_name: "Acme" },
    placements: keys.map((k) => ({ placement_key: k, channel: "website" })),
  }) as unknown as Campaign;

describe("placement board", () => {
  const placements = [
    placement("homepage_top"),
    placement("homepage_middle"),
    placement("site_footer_banner", { legacy_placement: "header" }),
    placement("site_popup", { aspect_ratio: "4:3" }),
    placement("app_home_banner", { aspect_ratio: "6.4:1", is_active: false }),
    placement("mystery_slot"),
  ];

  it("groups slots by page and marks who occupies them", () => {
    const groups = buildBoard(
      placements,
      [campaign(1, "running", ["homepage_top"]), campaign(2, "scheduled", ["homepage_middle"]), campaign(3, "draft", ["site_popup"])],
      [{ id: 7, title: "Simple", placement: "header", is_active: true, start_date: "2026-12-01", expiration_date: "2027-01-01" }],
      [{ placement_key: "homepage_top", placement_name: "", impressions: 40, clicks: 2, ctr: 5 }],
      "2026-12-21",
    );
    expect(groups.map((g) => g.key)).toEqual(["home", "site", "android", "other"]);
    const slot = (k: string) => groups.flatMap((g) => g.slots).find((s) => s.key === k)!;
    expect(slot("homepage_top")).toMatchObject({ state: "on_air", impressions: 40 });
    expect(slot("homepage_top").occupants[0]).toMatchObject({ sponsor: "Acme", href: "/admin/ads/campaigns/1" });
    expect(slot("homepage_middle").state).toBe("booked");
    expect(slot("site_popup").state).toBe("open"); // drafts don't occupy a slot
    expect(slot("site_popup").ratio).toBeCloseTo(4 / 3);
    expect(slot("site_footer_banner").occupants[0]).toMatchObject({ kind: "legacy", href: "/admin/ads/legacy/edit/7" });
    expect(slot("app_home_banner").state).toBe("off");

    expect(boardSummary(groups)).toEqual({ total: 5, onAir: 2, booked: 1, paused: 0, open: 2 });
  });

  it("ignores legacy ads that are off or outside their dates", () => {
    const today = "2026-12-21";
    expect(legacyIsLive({ is_active: true, start_date: "2026-12-21", expiration_date: "2026-12-21" }, today)).toBe(true);
    expect(legacyIsLive({ is_active: false, start_date: "2026-12-01", expiration_date: "2027-01-01" }, today)).toBe(false);
    expect(legacyIsLive({ is_active: true, start_date: "2026-12-22", expiration_date: "2027-01-01" }, today)).toBe(false);
    expect(legacyIsLive({ is_active: true, start_date: "2026-11-01", expiration_date: "2026-12-20T00:00:00Z" }, today)).toBe(false);
  });

  it("lists only the approvals that are waiting", () => {
    expect(pendingItems({ campaigns: 2, creatives: 1, agreements: 0 })).toEqual([
      { count: 2, label: "campaigns to approve", href: "/admin/ads/campaigns?status=pending_approval" },
      { count: 1, label: "creative to review", href: "/admin/ads/creatives" },
    ]);
    expect(pendingItems(undefined)).toEqual([]);
  });
});

describe("simple ad form", () => {
  const file = (name: string, type: string, size: number) => ({ name, type, size }) as File;

  it("defaults to local dates, 30 days apart", () => {
    const v = emptySimpleAd(new Date(2026, 11, 21, 23, 30));
    expect(v.start_date).toBe("2026-12-21");
    expect(v.expiration_date).toBe("2027-01-20");
  });

  it("validates required fields, dates and file sizes", () => {
    const v = { ...emptySimpleAd(new Date(2026, 11, 21)), start_date: "2026-12-21", expiration_date: "2026-12-01" };
    const e = validateSimpleAd(v, [file("huge.png", "image/png", 11 * 1024 * 1024)]);
    expect(e.title).toBeDefined();
    expect(e.description).toBeDefined();
    expect(e.expiration_date).toMatch(/before the start/);
    expect(e.media).toMatch(/huge\.png is too large/);
    expect(validateSimpleAd({ ...v, title: "T", description: "D", expiration_date: "2027-01-01" }, [file("v.mp4", "video/mp4", 40 * 1024 * 1024)])).toEqual({});
  });

  it("sends milliseconds and only a slideshow with several files", () => {
    const v = { ...emptySimpleAd(), title: " T ", description: "D", is_slideshow: true, slide_seconds: 8 };
    const one = simpleAdPayload(v, [new File(["a"], "a.png", { type: "image/png" })]);
    expect(one).toMatchObject({ title: "T", is_slideshow: false, slideshow_timer: 8000 });
    const two = simpleAdPayload(v, [new File(["a"], "a.png"), new File(["b"], "b.png")]);
    expect(two.is_slideshow).toBe(true);
  });
});
