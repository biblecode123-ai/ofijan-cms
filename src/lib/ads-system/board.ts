/**
 * The placement board on /admin/ads: every ad slot, grouped by where it
 * appears, with who occupies it now. Pure so it can be unit tested.
 */
import type { Ad } from "@/lib/api";
import type { Campaign, DashboardData, Placement } from "./types";
import { parseAspectRatio } from "./format";

export type SlotState = "on_air" | "booked" | "paused" | "open" | "off";

export interface SlotOccupant {
  kind: "campaign" | "legacy";
  id: number;
  name: string;
  sponsor: string | null;
  status: "running" | "scheduled" | "paused";
  href: string;
}

export interface BoardSlot {
  key: string;
  name: string;
  /** width / height, clamped so very wide strips still read as strips. */
  ratio: number;
  ratioLabel: string;
  state: SlotState;
  occupants: SlotOccupant[];
  impressions: number;
  clicks: number;
}

export interface BoardGroup {
  key: string;
  title: string;
  description: string;
  slots: BoardSlot[];
}

const GROUPS: { key: string; title: string; description: string; keys: string[] }[] = [
  { key: "home", title: "Homepage", description: "Top, middle and bottom of ofijan.com", keys: ["homepage_top", "homepage_middle", "homepage_bottom"] },
  { key: "exams", title: "Exam pages", description: "Exit exam, GAT and department pages", keys: ["exit_exam_banner", "gat_banner", "department_banner"] },
  { key: "site", title: "Every page", description: "Shown across the website", keys: ["site_footer_banner", "site_sticky_footer", "site_popup", "site_floating"] },
  { key: "blog", title: "Blog", description: "Next to blog posts", keys: ["blog_sidebar"] },
  { key: "android", title: "Android app", description: "Ofijan app screens", keys: ["app_home_banner", "app_category_banner"] },
];

const LIVE: SlotOccupant["status"][] = ["running", "scheduled", "paused"];

function campaignStatus(c: Campaign): SlotOccupant["status"] | null {
  const s = c.campaign_status as string;
  return (LIVE as string[]).includes(s) ? (s as SlotOccupant["status"]) : null;
}

/** True when a legacy ad is switched on and today is inside its dates. */
export function legacyIsLive(ad: Pick<Ad, "is_active" | "start_date" | "expiration_date">, today: string): boolean {
  if (!ad.is_active) return false;
  const start = (ad.start_date ?? "").slice(0, 10);
  const end = (ad.expiration_date ?? "").slice(0, 10);
  return (!start || start <= today) && (!end || end >= today);
}

function stateOf(placement: Placement, occupants: SlotOccupant[]): SlotState {
  if (!placement.is_active) return "off";
  if (occupants.some((o) => o.status === "running")) return "on_air";
  if (occupants.some((o) => o.status === "scheduled")) return "booked";
  if (occupants.some((o) => o.status === "paused")) return "paused";
  return "open";
}

const ORDER: Record<SlotOccupant["status"], number> = { running: 0, scheduled: 1, paused: 2 };

export function buildBoard(
  placements: Placement[],
  campaigns: Campaign[],
  legacyAds: Pick<Ad, "id" | "title" | "placement" | "is_active" | "start_date" | "expiration_date">[],
  byPlacement: DashboardData["by_placement"],
  today: string,
): BoardGroup[] {
  const stats = new Map(byPlacement.map((r) => [r.placement_key, r]));
  const slotFor = (p: Placement): BoardSlot => {
    const occupants: SlotOccupant[] = [];
    for (const c of campaigns) {
      const status = campaignStatus(c);
      if (!status || !c.placements?.some((cp) => cp.placement_key === p.placement_key)) continue;
      occupants.push({
        kind: "campaign",
        id: c.id,
        name: c.campaign_name,
        sponsor: c.advertiser?.company_name ?? null,
        status,
        href: `/admin/ads/campaigns/${c.id}`,
      });
    }
    if (p.legacy_placement) {
      for (const ad of legacyAds) {
        if (ad.placement !== p.legacy_placement || !legacyIsLive(ad, today)) continue;
        occupants.push({ kind: "legacy", id: ad.id, name: ad.title, sponsor: null, status: "running", href: `/admin/ads/legacy/edit/${ad.id}` });
      }
    }
    occupants.sort((a, b) => ORDER[a.status] - ORDER[b.status]);
    const ratio = parseAspectRatio(p.aspect_ratio) ?? 8;
    const s = stats.get(p.placement_key);
    return {
      key: p.placement_key,
      name: p.placement_name,
      ratio: Math.min(8, Math.max(0.75, ratio)),
      ratioLabel: p.aspect_ratio ?? "8:1",
      state: stateOf(p, occupants),
      occupants,
      impressions: Number(s?.impressions) || 0,
      clicks: Number(s?.clicks) || 0,
    };
  };

  const byKey = new Map(placements.map((p) => [p.placement_key, p]));
  const used = new Set<string>();
  const groups: BoardGroup[] = [];
  for (const g of GROUPS) {
    const slots = g.keys.filter((k) => byKey.has(k)).map((k) => {
      used.add(k);
      return slotFor(byKey.get(k)!);
    });
    if (slots.length) groups.push({ key: g.key, title: g.title, description: g.description, slots });
  }
  const rest = placements.filter((p) => !used.has(p.placement_key));
  if (rest.length) groups.push({ key: "other", title: "Other", description: "Other placements", slots: rest.map(slotFor) });
  return groups;
}

/** Counts for the headline: how many active slots are on air, booked, open. */
export function boardSummary(groups: BoardGroup[]) {
  const slots = groups.flatMap((g) => g.slots).filter((s) => s.state !== "off");
  return {
    total: slots.length,
    onAir: slots.filter((s) => s.state === "on_air").length,
    booked: slots.filter((s) => s.state === "booked").length,
    paused: slots.filter((s) => s.state === "paused").length,
    open: slots.filter((s) => s.state === "open").length,
  };
}

/** "2 campaigns to approve" style phrases for the items waiting on an admin. */
export function pendingItems(p: DashboardData["totals"]["pending_approvals"] | undefined) {
  if (!p) return [];
  const items = [
    { count: p.campaigns, one: "campaign to approve", many: "campaigns to approve", href: "/admin/ads/campaigns?status=pending_approval" },
    { count: p.creatives, one: "creative to review", many: "creatives to review", href: "/admin/ads/creatives" },
    { count: p.agreements, one: "agreement to approve", many: "agreements to approve", href: "/admin/ads/agreements?agreement_status=pending" },
  ];
  return items
    .filter((i) => Number(i.count) > 0)
    .map((i) => ({ count: Number(i.count), label: Number(i.count) === 1 ? i.one : i.many, href: i.href }));
}
