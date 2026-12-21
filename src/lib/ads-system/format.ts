/** Formatting and status helpers for the ads admin pages. */
import { format, subDays } from "date-fns";
import type { CampaignAction, CampaignStatus, DateRange } from "./types";

/** CTR = clicks / impressions × 100, two decimals, 0 when no impressions. */
export function computeCtr(clicks: number | null | undefined, impressions: number | null | undefined): number {
  const c = Number(clicks) || 0;
  const i = Number(impressions) || 0;
  if (i <= 0) return 0;
  return Math.round((c / i) * 10000) / 100;
}

export function formatNumber(value: number | string | null | undefined): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return "0";
  return new Intl.NumberFormat("en-US").format(n);
}

/** "3.25%" from a CTR value that is already a percentage. */
export function formatPercent(value: number | string | null | undefined, digits = 2): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return `${(0).toFixed(digits)}%`;
  return `${n.toFixed(digits)}%`;
}

/** "ETB 12,500.00". */
export function formatMoney(amount: number | string | null | undefined, currency = "ETB"): string {
  const n = Number(amount);
  const value = Number.isFinite(n) ? n : 0;
  return `${(currency || "ETB").toUpperCase()} ${new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)}`;
}

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Date from an API value. A date-only "YYYY-MM-DD" (agreement start/end,
 * payment dates) is a calendar day, so it is read in local time: new Date()
 * would read it as UTC midnight and show the day before for admins west of
 * UTC. Full ISO timestamps keep their own offset.
 */
export function parseDateValue(value: string | null | undefined): Date | null {
  if (!value) return null;
  const m = DATE_ONLY.exec(value.trim());
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDate(value: string | null | undefined, pattern = "MMM d, yyyy"): string {
  const d = parseDateValue(value);
  return d ? format(d, pattern) : "—";
}

export function formatDateTime(value: string | null | undefined): string {
  return formatDate(value, "MMM d, yyyy HH:mm");
}

/** "pending_approval" → "Pending approval". */
export function humanize(value: string | null | undefined): string {
  if (!value) return "—";
  const s = value.replace(/[_-]+/g, " ").trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Last N days ending today, as YYYY-MM-DD strings (default 30 days). */
export function defaultDateRange(days = 30, today: Date = new Date()): DateRange {
  return {
    from: format(subDays(today, days - 1), "yyyy-MM-dd"),
    to: format(today, "yyyy-MM-dd"),
  };
}

/** "8:1" → 8, "6.4:1" → 6.4, "4:3" → 1.333…; null when unparseable. */
export function parseAspectRatio(ratio: string | null | undefined): number | null {
  if (!ratio) return null;
  const m = /^\s*(\d+(?:\.\d+)?)\s*[:x/]\s*(\d+(?:\.\d+)?)\s*$/i.exec(ratio);
  if (!m) return null;
  const w = Number(m[1]);
  const h = Number(m[2]);
  if (!w || !h) return null;
  return w / h;
}

/** Value for a datetime-local input from an ISO string (local time). */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return format(d, "yyyy-MM-dd'T'HH:mm");
}

/** ISO string from a datetime-local input value; "" stays "". */
export function fromLocalInput(value: string | null | undefined): string {
  if (!value) return "";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString();
}

/** Percent of a target reached, capped to 0–100; null when there is no target. */
export function progressPct(value: number | null | undefined, target: number | null | undefined): number | null {
  const t = Number(target);
  if (!t || t <= 0) return null;
  const v = Number(value) || 0;
  return Math.max(0, Math.min(100, Math.round((v / t) * 1000) / 10));
}

type Tone = "neutral" | "info" | "success" | "warning" | "danger" | "muted";

const TONE_CLASSES: Record<Tone, string> = {
  neutral: "bg-slate-50 text-slate-700 border-slate-200",
  info: "bg-blue-50 text-blue-700 border-blue-200",
  success: "bg-emerald-50 text-emerald-700 border-emerald-200",
  warning: "bg-amber-50 text-amber-800 border-amber-200",
  danger: "bg-red-50 text-red-700 border-red-200",
  muted: "bg-slate-100 text-slate-500 border-slate-200",
};

const STATUS_TONES: Record<string, Tone> = {
  // campaign
  draft: "neutral",
  pending_approval: "warning",
  approved: "info",
  scheduled: "info",
  running: "success",
  paused: "warning",
  completed: "muted",
  rejected: "danger",
  cancelled: "muted",
  ended: "muted",
  // agreement
  pending: "warning",
  active: "success",
  expired: "muted",
  // payment
  unpaid: "danger",
  partially_paid: "warning",
  paid: "success",
  refunded: "muted",
  // advertiser
  inactive: "neutral",
  archived: "muted",
  // creative
  pending_review: "warning",
};

export function statusClass(status: string | null | undefined): string {
  return TONE_CLASSES[STATUS_TONES[status ?? ""] ?? "neutral"];
}

/** Lifecycle actions offered for each campaign status (approve/reject need input). */
export function campaignActions(status: CampaignStatus): CampaignAction[] {
  switch (status) {
    case "draft":
    case "rejected":
      return ["submit", "cancel"];
    case "pending_approval":
      return ["approve", "reject", "cancel"];
    case "approved":
    case "scheduled":
      return ["activate", "pause", "cancel"];
    case "running":
      return ["pause", "complete", "cancel"];
    case "paused":
      return ["resume", "complete", "cancel"];
    default:
      return [];
  }
}

export const CAMPAIGN_ACTION_LABELS: Record<CampaignAction, string> = {
  submit: "Submit for approval",
  approve: "Approve",
  reject: "Reject",
  activate: "Activate",
  pause: "Pause",
  resume: "Resume",
  cancel: "Cancel campaign",
  complete: "Mark completed",
};

/** True when the agreement is not fully paid, so approval needs an override reason. */
export function needsPaymentOverride(paymentStatus: string | null | undefined, hasAgreement: boolean): boolean {
  if (!hasAgreement) return false;
  return paymentStatus !== "paid";
}

export function bytesLabel(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
