/**
 * Admin client for the sponsorship ads system: advertisers, agreements,
 * payments, campaigns, creatives, placements, audiences, analytics and the
 * audit log. Every call goes through fetchApi (login token, proxy, error
 * mapping). Multipart bodies are FormData with no Content-Type header so the
 * browser sets the boundary; updates with files go as POST + _method=PUT.
 */
import { fetchApi, getToken } from "@/lib/api";
import type {
  Advertiser,
  AdvertiserDetail,
  AdvertiserInput,
  AdvertiserListParams,
  Agreement,
  AgreementDetail,
  AgreementInput,
  AgreementListParams,
  AgreementPayment,
  AgreementStatus,
  AudienceOptions,
  AuditLogEntry,
  Campaign,
  CampaignAnalytics,
  CampaignInput,
  CampaignListParams,
  Creative,
  CreativeInput,
  CreativeStatus,
  DashboardData,
  DateRange,
  Eligibility,
  Paginated,
  PaymentInput,
  Placement,
  PlacementInput,
} from "./types";

type QueryValue = string | number | boolean | null | undefined;

/** Query string with empty values left out ("" / null / undefined). */
export function buildQuery(params: Record<string, QueryValue> = {}): string {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    if (typeof value === "string") {
      const v = value.trim();
      if (!v) continue;
      q.set(key, v);
    } else if (typeof value === "boolean") {
      q.set(key, value ? "1" : "0");
    } else {
      q.set(key, String(value));
    }
  }
  const s = q.toString();
  return s ? `?${s}` : "";
}

/**
 * Normalise a list response. fetchApi keeps the wrapper for paginated
 * responses ({data, meta:{pagination}}) and unwraps plain ones to the array.
 */
export function toPaginated<T>(raw: unknown, fallbackPerPage = 20): Paginated<T> {
  const r = raw as any;
  const list: T[] = Array.isArray(r) ? r : Array.isArray(r?.data) ? r.data : [];
  const p = r?.meta?.pagination ?? (r?.meta?.current_page !== undefined ? r.meta : null) ??
    (r?.current_page !== undefined ? r : null);
  if (p) {
    return {
      data: list,
      pagination: {
        current_page: Number(p.current_page) || 1,
        per_page: Number(p.per_page) || fallbackPerPage,
        total: Number(p.total ?? list.length) || 0,
        total_pages: Math.max(1, Number(p.total_pages ?? p.last_page) || 1),
      },
    };
  }
  return {
    data: list,
    pagination: { current_page: 1, per_page: list.length || fallbackPerPage, total: list.length, total_pages: 1 },
  };
}

/** Plain array from a list response that may or may not be paginated. */
export function toList<T>(raw: unknown): T[] {
  return toPaginated<T>(raw).data;
}

/**
 * FormData from a plain object. Booleans become 1/0, arrays become key[]
 * entries, Files are appended as is, undefined/null are left out. Empty
 * strings are kept so a field can be cleared (Laravel turns them into null).
 */
export function toFormData(data: Record<string, unknown>, method?: "PUT"): FormData {
  const fd = new FormData();
  if (method) fd.append("_method", method);
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined || value === null) continue;
    if (typeof File !== "undefined" && value instanceof File) {
      fd.append(key, value);
    } else if (typeof Blob !== "undefined" && value instanceof Blob) {
      fd.append(key, value);
    } else if (Array.isArray(value)) {
      value.forEach((v) => fd.append(`${key}[]`, typeof v === "boolean" ? (v ? "1" : "0") : String(v)));
    } else if (typeof value === "boolean") {
      fd.append(key, value ? "1" : "0");
    } else {
      fd.append(key, String(value));
    }
  }
  return fd;
}

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});

function filenameFromDisposition(disposition: string | null, fallback: string): string {
  if (!disposition) return fallback;
  const star = /filename\*=(?:UTF-8'')?([^;]+)/i.exec(disposition);
  if (star) {
    try {
      return decodeURIComponent(star[1].trim().replace(/^"|"$/g, ""));
    } catch {
      /* fall through */
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(disposition);
  return plain ? plain[1].trim() : fallback;
}

/**
 * Download a file from an authenticated admin endpoint (CSV export, contract,
 * receipt). Uses fetch with the Bearer token, then saves the blob.
 */
export async function downloadFile(endpoint: string, fallbackName: string): Promise<void> {
  const token = getToken();
  const res = await fetch(`/api/v1${endpoint}`, {
    headers: {
      Accept: "*/*",
      "X-Requested-With": "XMLHttpRequest",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) {
    let message = `Download failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.message) message = body.message;
    } catch {
      /* not JSON */
    }
    throw new Error(message);
  }
  const blob = await res.blob();
  const name = filenameFromDisposition(res.headers.get("content-disposition"), fallbackName);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- Advertisers ----------
const ADV = "/admin/advertisers";

export const advertisersApi = {
  list: async (params: AdvertiserListParams = {}) =>
    toPaginated<Advertiser>(
      await fetchApi<unknown>(`${ADV}${buildQuery({ per_page: 20, ...params } as Record<string, QueryValue>)}`),
      params.per_page ?? 20,
    ),
  /** Every advertiser for a select box (up to 200, active and inactive). */
  options: async () =>
    toList<Advertiser>(await fetchApi<unknown>(`${ADV}${buildQuery({ per_page: 200 })}`)),
  get: (id: number) => fetchApi<AdvertiserDetail>(`${ADV}/${id}`),
  create: (input: AdvertiserInput) =>
    fetchApi<Advertiser>(ADV, { method: "POST", body: toFormData({ ...input }) }),
  update: (id: number, input: AdvertiserInput) =>
    fetchApi<Advertiser>(`${ADV}/${id}`, { method: "POST", body: toFormData({ ...input }, "PUT") }),
  archive: (id: number) => fetchApi<Advertiser>(`${ADV}/${id}/archive`, json("POST")),
  restore: (id: number) => fetchApi<Advertiser>(`${ADV}/${id}/restore`, json("POST")),
  remove: (id: number) => fetchApi<unknown>(`${ADV}/${id}`, json("DELETE")),
};

// ---------- Agreements & payments ----------
const AGR = "/admin/ad-agreements";

export const agreementsApi = {
  list: async (params: AgreementListParams = {}) =>
    toPaginated<Agreement>(
      await fetchApi<unknown>(`${AGR}${buildQuery({ per_page: 20, ...params } as Record<string, QueryValue>)}`),
      params.per_page ?? 20,
    ),
  /** Agreements of one advertiser, for the campaign wizard. */
  forAdvertiser: async (advertiserId: number) =>
    toList<Agreement>(await fetchApi<unknown>(`${AGR}${buildQuery({ advertiser_id: advertiserId, per_page: 100 })}`)),
  get: (id: number) => fetchApi<AgreementDetail>(`${AGR}/${id}`),
  create: (input: AgreementInput) => fetchApi<Agreement>(AGR, json("POST", input)),
  update: (id: number, input: Partial<AgreementInput>) => fetchApi<Agreement>(`${AGR}/${id}`, json("PUT", input)),
  approve: (id: number) => fetchApi<Agreement>(`${AGR}/${id}/approve`, json("POST")),
  setStatus: (id: number, status: AgreementStatus, reason?: string) =>
    fetchApi<Agreement>(`${AGR}/${id}/status`, json("POST", reason ? { status, reason } : { status })),
  uploadContract: (id: number, file: File) =>
    fetchApi<Agreement>(`${AGR}/${id}/contract`, { method: "POST", body: toFormData({ contract: file }) }),
  downloadContract: (id: number, fallbackName = `agreement-${id}-contract`) =>
    downloadFile(`${AGR}/${id}/contract`, fallbackName),
  payments: async (id: number) => toList<AgreementPayment>(await fetchApi<unknown>(`${AGR}/${id}/payments`)),
  recordPayment: (id: number, input: PaymentInput) =>
    fetchApi<AgreementPayment>(`${AGR}/${id}/payments`, { method: "POST", body: toFormData({ ...input }) }),
  downloadReceipt: (paymentId: number, fallbackName = `payment-${paymentId}-receipt`) =>
    downloadFile(`/admin/ad-payments/${paymentId}/receipt`, fallbackName),
};

// ---------- Campaigns ----------
const CMP = "/admin/ad-campaigns";

export const campaignsApi = {
  list: async (params: CampaignListParams = {}) =>
    toPaginated<Campaign>(
      await fetchApi<unknown>(`${CMP}${buildQuery({ per_page: 20, ...params } as Record<string, QueryValue>)}`),
      params.per_page ?? 20,
    ),
  get: (id: number) => fetchApi<Campaign>(`${CMP}/${id}`),
  create: (input: CampaignInput) => fetchApi<Campaign>(CMP, json("POST", input)),
  update: (id: number, input: Partial<CampaignInput>) => fetchApi<Campaign>(`${CMP}/${id}`, json("PUT", input)),
  remove: (id: number) => fetchApi<unknown>(`${CMP}/${id}`, json("DELETE")),
  eligibility: (id: number) => fetchApi<Eligibility>(`${CMP}/${id}/eligibility`),
  submit: (id: number) => fetchApi<Campaign>(`${CMP}/${id}/submit`, json("POST")),
  approve: (id: number, paymentOverrideReason?: string) =>
    fetchApi<Campaign>(
      `${CMP}/${id}/approve`,
      json("POST", paymentOverrideReason ? { payment_override_reason: paymentOverrideReason } : {}),
    ),
  reject: (id: number, reason: string) => fetchApi<Campaign>(`${CMP}/${id}/reject`, json("POST", { reason })),
  activate: (id: number) => fetchApi<Campaign>(`${CMP}/${id}/activate`, json("POST")),
  pause: (id: number) => fetchApi<Campaign>(`${CMP}/${id}/pause`, json("POST")),
  resume: (id: number) => fetchApi<Campaign>(`${CMP}/${id}/resume`, json("POST")),
  cancel: (id: number, reason?: string) =>
    fetchApi<Campaign>(`${CMP}/${id}/cancel`, json("POST", reason ? { reason } : {})),
  complete: (id: number) => fetchApi<Campaign>(`${CMP}/${id}/complete`, json("POST")),
  creatives: async (id: number) => toList<Creative>(await fetchApi<unknown>(`${CMP}/${id}/creatives`)),
  addCreative: (id: number, input: CreativeInput) =>
    fetchApi<Creative>(`${CMP}/${id}/creatives`, { method: "POST", body: toFormData({ ...input }) }),
};

// ---------- Creatives ----------
const CRV = "/admin/ad-creatives";

export const creativesApi = {
  list: async (params: { status?: CreativeStatus | ""; campaign_id?: number | ""; page?: number; per_page?: number } = {}) =>
    toPaginated<Creative>(await fetchApi<unknown>(`${CRV}${buildQuery(params as Record<string, QueryValue>)}`)),
  get: (id: number) => fetchApi<Creative>(`${CRV}/${id}`),
  /** Not allowed on approved creatives: use replace() for those. */
  update: (id: number, input: Partial<CreativeInput>) =>
    fetchApi<Creative>(`${CRV}/${id}`, { method: "POST", body: toFormData({ ...input }, "PUT") }),
  submit: (id: number) => fetchApi<Creative>(`${CRV}/${id}/submit`, json("POST")),
  approve: (id: number, notes?: string) =>
    fetchApi<Creative>(`${CRV}/${id}/approve`, json("POST", notes ? { notes } : {})),
  reject: (id: number, notes: string) => fetchApi<Creative>(`${CRV}/${id}/reject`, json("POST", { notes })),
  archive: (id: number) => fetchApi<Creative>(`${CRV}/${id}/archive`, json("POST")),
  replace: (id: number, input: CreativeInput) =>
    fetchApi<Creative>(`${CRV}/${id}/replace`, { method: "POST", body: toFormData({ ...input }) }),
};

// ---------- Placements & audiences ----------
export const placementsApi = {
  list: async () => toList<Placement>(await fetchApi<unknown>("/admin/ad-placements")),
  update: (id: number, input: PlacementInput) =>
    fetchApi<Placement>(`/admin/ad-placements/${id}`, json("PUT", input)),
};

export const audiencesApi = {
  get: async (): Promise<AudienceOptions> => {
    const raw = await fetchApi<Partial<AudienceOptions>>("/admin/ad-audiences");
    return {
      audiences: Array.isArray(raw?.audiences) ? raw.audiences : [],
      departments: Array.isArray(raw?.departments) ? raw.departments : [],
      categories: Array.isArray(raw?.categories) ? raw.categories : [],
    };
  },
};

// ---------- Analytics ----------
const ANL = "/admin/ad-analytics";

export const analyticsApi = {
  dashboard: (range: DateRange) => fetchApi<DashboardData>(`${ANL}/dashboard${buildQuery({ ...range })}`),
  campaign: (id: number, range?: Partial<DateRange>) =>
    fetchApi<CampaignAnalytics>(`${ANL}/campaigns/${id}${buildQuery({ ...(range ?? {}) })}`),
  exportPath: (params: { scope: "campaigns" | "campaign"; campaign_id?: number; from?: string; to?: string }) =>
    `${ANL}/export${buildQuery(params)}`,
  exportCsv: (params: { scope: "campaigns" | "campaign"; campaign_id?: number; from?: string; to?: string }) =>
    downloadFile(
      analyticsApi.exportPath(params),
      params.scope === "campaign" ? `campaign-${params.campaign_id}-report.csv` : "ad-campaigns-report.csv",
    ),
};

// ---------- Audit log ----------
export const auditLogsApi = {
  list: async (params: { entity_type?: string; entity_id?: number; page?: number } = {}) =>
    toPaginated<AuditLogEntry>(
      await fetchApi<unknown>(`/admin/ad-audit-logs${buildQuery(params as Record<string, QueryValue>)}`),
    ),
};

export const adsAdminApi = {
  advertisers: advertisersApi,
  agreements: agreementsApi,
  campaigns: campaignsApi,
  creatives: creativesApi,
  placements: placementsApi,
  audiences: audiencesApi,
  analytics: analyticsApi,
  auditLogs: auditLogsApi,
};
