/**
 * Exclusive title sponsor: admin client, types and the small pure helpers the
 * screens share. Part of the ads system (same login, permissions, audit log
 * and event tracking); kept apart from campaign reporting on purpose.
 */
import { fetchApi } from "@/lib/api";
import { buildQuery, toFormData, toPaginated } from "./api";
import type { DateRange, Paginated } from "./types";

export type TitleSponsorStatus = "draft" | "scheduled" | "active" | "expired" | "inactive";
export type TitleSponsorVariant = "homepage" | "landing" | "compact";
export type TitleSponsorPageKey =
  | "home"
  | "exit_exam"
  | "gat"
  | "exit_exam_department"
  | "exams"
  | "blueprint"
  | "blueprint_department";

export const TITLE_SPONSOR_STATUSES: TitleSponsorStatus[] = ["draft", "scheduled", "active", "expired", "inactive"];

export const VARIANT_LABELS: Record<TitleSponsorVariant, string> = {
  homepage: "Homepage (large)",
  landing: "Landing (medium)",
  compact: "Compact (one line)",
};

export interface TitleSponsorPageInfo {
  page_key: TitleSponsorPageKey;
  page_name: string;
  path: string;
  position: string;
  default_variant: TitleSponsorVariant;
  default_show_cta: boolean;
}

export interface TitleSponsorSettings {
  pages: TitleSponsorPageInfo[];
  variants: TitleSponsorVariant[];
  timezone: string;
  today: string;
  allow_overlap: boolean;
  logo: {
    max_kb: number;
    min_width: number;
    min_height: number;
    max_width: number;
    max_height: number;
    mimes: string[];
  };
  current: { id: number; sponsor_name: string } | null;
}

export interface TitleSponsorLogo {
  url: string;
  width: number | null;
  height: number | null;
}

/** What the website receives (also the preview and the published version). */
export interface TitleSponsorPublic {
  id: number;
  label: string;
  sponsor_name: string;
  description: string | null;
  partnership_statement: string | null;
  website_url: string | null;
  cta: { text: string; url: string } | null;
  logo: TitleSponsorLogo | null;
  logo_dark: TitleSponsorLogo | null;
  logo_alt: string;
  start_date: string | null;
  end_date: string | null;
  ends_at: string | null;
  placements: Partial<
    Record<TitleSponsorPageKey, { enabled: boolean; variant: TitleSponsorVariant; message: string | null; show_cta: boolean }>
  >;
}

export interface TitleSponsorPlacement {
  page_key: TitleSponsorPageKey;
  page_name: string;
  path: string;
  position: string;
  is_enabled: boolean;
  variant: TitleSponsorVariant;
  display_message: string | null;
  show_cta: boolean;
}

export interface TitleSponsorConflict {
  id: number;
  sponsor_name: string;
  start_date: string | null;
  end_date: string | null;
  message: string;
}

export interface TitleSponsorship {
  id: number;
  advertiser: { id: number; company_name: string } | null;
  advertiser_id: number;
  agreement: {
    id: number;
    agreement_number: string | null;
    title: string | null;
    agreement_status: string | null;
    payment_status: string | null;
  } | null;
  agreement_id: number | null;
  sponsor_name: string;
  description: string | null;
  partnership_statement: string | null;
  website_url: string | null;
  cta_text: string | null;
  cta_url: string | null;
  logo_url: string | null;
  logo_width: number | null;
  logo_height: number | null;
  logo_dark_url: string | null;
  logo_dark_width: number | null;
  logo_dark_height: number | null;
  logo_alt: string | null;
  start_date: string | null;
  end_date: string | null;
  internal_notes: string | null;
  status: TitleSponsorStatus;
  publication_status: "draft" | "published" | "inactive";
  has_unpublished_changes: boolean;
  published_start_date: string | null;
  published_end_date: string | null;
  published_at: string | null;
  published_by: { id: number; name: string } | null;
  publish_count: number;
  deactivated_at: string | null;
  deactivated_by: { id: number; name: string } | null;
  deactivation_reason: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface TitleSponsorshipDetail extends TitleSponsorship {
  placements: TitleSponsorPlacement[];
  preview: TitleSponsorPublic;
  published: TitleSponsorPublic | null;
  conflicts: TitleSponsorConflict[];
  publish_problems: Record<string, string[]>;
}

export interface TitleSponsorInput {
  advertiser_id?: number;
  agreement_id?: number | "" | null;
  sponsor_name?: string;
  description?: string;
  partnership_statement?: string;
  website_url?: string;
  cta_text?: string;
  cta_url?: string;
  logo_alt?: string;
  start_date?: string;
  end_date?: string;
  internal_notes?: string;
  logo?: File | null;
  logo_dark?: File | null;
  remove_logo_dark?: boolean;
}

export interface TitleSponsorPlacementInput {
  page_key: TitleSponsorPageKey;
  is_enabled: boolean;
  variant: TitleSponsorVariant;
  display_message: string | null;
  show_cta: boolean;
}

export interface TitleSponsorAnalytics {
  sponsorship: { id: number; sponsor_name: string; status: TitleSponsorStatus; start_date: string | null; end_date: string | null };
  from: string;
  to: string;
  timezone: string;
  totals: { impressions: number; unique_impressions: number; clicks: number; ctr: number; unique_reach_estimated: number };
  by_page: { page_key: TitleSponsorPageKey; page_name: string; impressions: number; clicks: number; ctr: number }[];
  daily: { date: string; impressions: number; clicks: number }[];
  counting: { impression_dedupe_minutes: number; click_dedupe_seconds: number };
}

const TS = "/admin/title-sponsors";

const jsonBody = (method: string, body?: unknown): RequestInit => ({
  method,
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});

/** Multipart body for create/update. Empty strings stay so a field can be cleared. */
export function titleSponsorFormData(input: TitleSponsorInput, method?: "PUT"): FormData {
  const { logo, logo_dark, ...rest } = input;
  const data: Record<string, unknown> = { ...rest };
  if (logo) data.logo = logo;
  if (logo_dark) data.logo_dark = logo_dark;
  if (data.agreement_id === null) data.agreement_id = "";
  return toFormData(data, method);
}

export const titleSponsorsApi = {
  list: async (params: { status?: TitleSponsorStatus | ""; search?: string; page?: number; per_page?: number } = {}) =>
    toPaginated<TitleSponsorship>(
      await fetchApi<unknown>(`${TS}${buildQuery({ per_page: 20, ...params })}`),
      params.per_page ?? 20,
    ) as Paginated<TitleSponsorship>,
  settings: () => fetchApi<TitleSponsorSettings>(`${TS}/pages`),
  checkDates: (start_date: string, end_date: string, except_id?: number) =>
    fetchApi<{ ok: boolean; conflicts: TitleSponsorConflict[] }>(
      `${TS}/check-dates${buildQuery({ start_date, end_date, except_id })}`,
    ),
  get: (id: number) => fetchApi<TitleSponsorshipDetail>(`${TS}/${id}`),
  create: (input: TitleSponsorInput) =>
    fetchApi<TitleSponsorshipDetail>(TS, { method: "POST", body: titleSponsorFormData(input) }),
  update: (id: number, input: TitleSponsorInput) =>
    fetchApi<TitleSponsorshipDetail>(`${TS}/${id}`, { method: "POST", body: titleSponsorFormData(input, "PUT") }),
  savePlacements: (id: number, placements: TitleSponsorPlacementInput[]) =>
    fetchApi<TitleSponsorshipDetail>(`${TS}/${id}/placements`, jsonBody("PUT", { placements })),
  publish: (id: number) => fetchApi<TitleSponsorshipDetail>(`${TS}/${id}/publish`, jsonBody("POST")),
  deactivate: (id: number, reason?: string) =>
    fetchApi<TitleSponsorshipDetail>(`${TS}/${id}/deactivate`, jsonBody("POST", reason ? { reason } : {})),
  discardChanges: (id: number) => fetchApi<TitleSponsorshipDetail>(`${TS}/${id}/discard-changes`, jsonBody("POST")),
  remove: (id: number) => fetchApi<unknown>(`${TS}/${id}`, jsonBody("DELETE")),
  analytics: (id: number, range?: Partial<DateRange>) =>
    fetchApi<TitleSponsorAnalytics>(`${TS}/${id}/analytics${buildQuery({ from: range?.from, to: range?.to })}`),
};

/* ---------- Pure helpers ---------- */

export const STATUS_HELP: Record<TitleSponsorStatus, string> = {
  draft: "Not published yet. Nothing shows on the website.",
  scheduled: "Published. It starts showing on its start date.",
  active: "Published and showing on the website now.",
  expired: "Its end date has passed. It no longer shows.",
  inactive: "Turned off. It no longer shows.",
};

/** Plain-language publish problems, in a stable order. */
export function problemList(problems: Record<string, string[]> | null | undefined): string[] {
  if (!problems) return [];
  return Object.values(problems).flat().filter(Boolean);
}

export interface LogoLimits {
  max_kb: number;
  min_width: number;
  min_height: number;
  max_width: number;
  max_height: number;
  mimes: string[];
}

export const DEFAULT_LOGO_LIMITS: LogoLimits = {
  max_kb: 2048,
  min_width: 120,
  min_height: 40,
  max_width: 4000,
  max_height: 4000,
  mimes: ["image/jpeg", "image/png", "image/webp"],
};

/** Type and size check before upload (the server checks again). */
export function checkLogoFile(file: { type: string; size: number }, limits: LogoLimits = DEFAULT_LOGO_LIMITS): string | null {
  const mimes = limits.mimes.length ? limits.mimes : DEFAULT_LOGO_LIMITS.mimes;
  if (!mimes.includes(file.type)) return "Use a PNG, JPG or WEBP image.";
  if (file.size > limits.max_kb * 1024) return `The logo must be ${Math.round(limits.max_kb / 1024)} MB or smaller.`;
  return null;
}

/** Pixel size check, once the image has loaded in the browser. */
export function checkLogoDimensions(width: number, height: number, limits: LogoLimits = DEFAULT_LOGO_LIMITS): string | null {
  if (width < limits.min_width || height < limits.min_height) {
    return `The logo is too small (${width}×${height}). It must be at least ${limits.min_width}×${limits.min_height} pixels.`;
  }
  if (width > limits.max_width || height > limits.max_height) {
    return `The logo is too large (${width}×${height}). It must be at most ${limits.max_width}×${limits.max_height} pixels.`;
  }
  return null;
}

/** Reads an image file's pixel size in the browser. */
export function readImageSize(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      reject(new Error("The file could not be read as an image."));
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
}

/** True when the placement rows differ from what was loaded. */
export function placementsChanged(a: TitleSponsorPlacementInput[], b: TitleSponsorPlacementInput[]): boolean {
  if (a.length !== b.length) return true;
  const key = (p: TitleSponsorPlacementInput) =>
    `${p.page_key}|${p.is_enabled ? 1 : 0}|${p.variant}|${(p.display_message ?? "").trim()}|${p.show_cta ? 1 : 0}`;
  const left = a.map(key).sort().join("\n");
  const right = b.map(key).sort().join("\n");
  return left !== right;
}

export function toPlacementInputs(rows: TitleSponsorPlacement[]): TitleSponsorPlacementInput[] {
  return rows.map(({ page_key, is_enabled, variant, display_message, show_cta }) => ({
    page_key,
    is_enabled,
    variant,
    display_message,
    show_cta,
  }));
}

/** What the website draws for one page: the same rules as the website's own code. */
export interface TitleSponsorPreviewView {
  variant: TitleSponsorVariant;
  sponsorName: string;
  message: string | null;
  logo: TitleSponsorLogo | null;
  logoAlt: string;
  href: string | null;
  cta: { text: string; url: string } | null;
}

export function previewViewFor(
  payload: TitleSponsorPublic | null | undefined,
  placement: Pick<TitleSponsorPlacementInput, "variant" | "display_message" | "show_cta">,
): TitleSponsorPreviewView | null {
  if (!payload || !payload.sponsor_name) return null;
  const message = placement.display_message && placement.display_message.trim() !== ""
    ? placement.display_message
    : payload.partnership_statement;
  return {
    variant: placement.variant,
    sponsorName: payload.sponsor_name,
    message: message ?? null,
    logo: payload.logo,
    logoAlt: payload.logo_alt || `${payload.sponsor_name} logo`,
    href: payload.website_url ?? payload.cta?.url ?? null,
    cta: placement.show_cta ? payload.cta : null,
  };
}
