/**
 * Types for the sponsorship ads admin API (/api/v1/admin/advertisers,
 * /admin/ad-*). Source of truth: the backend API contract v1.
 */

export type Channel = "website" | "android";
export const CHANNELS: Channel[] = ["website", "android"];

export interface Pagination {
  current_page: number;
  per_page: number;
  total: number;
  total_pages: number;
}

export interface Paginated<T> {
  data: T[];
  pagination: Pagination;
}

// ---------- Advertisers ----------
export type AdvertiserStatus = "active" | "inactive" | "archived";

export interface Advertiser {
  id: number;
  company_name: string;
  contact_person: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  website_url: string | null;
  logo_url: string | null;
  industry: string | null;
  status: AdvertiserStatus;
  internal_notes: string | null;
  is_legacy: boolean;
  agreements_count?: number;
  campaigns_count?: number;
  created_by?: number | { id: number; name: string } | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface AdvertiserDetail extends Advertiser {
  agreements?: Agreement[];
  campaigns?: Campaign[];
  performance?: { impressions: number; clicks: number; ctr: number };
}

export interface AdvertiserInput {
  company_name: string;
  contact_person?: string;
  email?: string;
  phone?: string;
  address?: string;
  website_url?: string;
  industry?: string;
  status?: AdvertiserStatus;
  internal_notes?: string;
  logo?: File | null;
}

export interface AdvertiserListParams {
  search?: string;
  status?: AdvertiserStatus | "";
  page?: number;
  per_page?: number;
}

// ---------- Agreements ----------
export type AgreementStatus =
  | "draft"
  | "pending"
  | "approved"
  | "active"
  | "completed"
  | "cancelled"
  | "expired";
export const AGREEMENT_STATUSES: AgreementStatus[] = [
  "draft",
  "pending",
  "approved",
  "active",
  "completed",
  "cancelled",
  "expired",
];
/** Statuses accepted by POST /{id}/status (approve has its own action). */
export const AGREEMENT_SETTABLE_STATUSES: AgreementStatus[] = [
  "draft",
  "pending",
  "active",
  "completed",
  "cancelled",
  "expired",
];

export type PaymentStatus = "unpaid" | "partially_paid" | "paid" | "refunded" | "cancelled";
export const PAYMENT_STATUSES: PaymentStatus[] = ["unpaid", "partially_paid", "paid", "refunded", "cancelled"];

export interface AgreementPayment {
  id: number;
  agreement_id?: number;
  amount_due: number | string | null;
  amount_paid: number | string;
  currency: string | null;
  payment_date: string | null;
  payment_reference: string | null;
  payment_method: string | null;
  internal_notes: string | null;
  recorded_by?: { id: number; name: string } | null;
  has_receipt?: boolean;
  created_at?: string | null;
}

export interface Agreement {
  id: number;
  advertiser_id: number;
  advertiser?: { id: number; company_name: string } | null;
  agreement_number: string;
  title: string;
  description: string | null;
  total_amount: number | string;
  currency: string;
  start_date: string;
  end_date: string;
  payment_terms: string | null;
  channels: Channel[] | null;
  placement_keys: string[] | null;
  target_audience: string | null;
  deliverables: string | null;
  special_conditions: string | null;
  internal_notes: string | null;
  allow_exclusive: boolean;
  agreement_status: AgreementStatus;
  payment_status: PaymentStatus;
  has_contract?: boolean;
  contract_file_name?: string | null;
  approved_by?: number | { id: number; name: string } | null;
  approved_at?: string | null;
  campaigns_count?: number;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface AgreementDetail extends Agreement {
  payments?: AgreementPayment[];
  campaigns?: Campaign[];
  amount_paid?: number | string;
  balance_due?: number | string;
}

export interface AgreementInput {
  advertiser_id: number;
  agreement_number?: string;
  title: string;
  description?: string;
  total_amount: number;
  currency?: string;
  start_date: string;
  end_date: string;
  payment_terms?: string;
  channels?: Channel[];
  placement_keys?: string[];
  target_audience?: string;
  deliverables?: string;
  special_conditions?: string;
  internal_notes?: string;
  allow_exclusive?: boolean;
  agreement_status?: AgreementStatus;
  payment_status?: PaymentStatus;
}

export interface AgreementListParams {
  search?: string;
  agreement_status?: AgreementStatus | "";
  payment_status?: PaymentStatus | "";
  advertiser_id?: number | "";
  page?: number;
  per_page?: number;
}

export interface PaymentInput {
  amount_due?: number | null;
  amount_paid: number;
  currency?: string;
  payment_date: string;
  payment_reference?: string;
  payment_method?: string;
  internal_notes?: string;
  receipt?: File | null;
}

// ---------- Campaigns ----------
export type CampaignStatus =
  | "draft"
  | "pending_approval"
  | "approved"
  | "scheduled"
  | "running"
  | "paused"
  | "completed"
  | "rejected"
  | "cancelled";
export const CAMPAIGN_STATUSES: CampaignStatus[] = [
  "draft",
  "pending_approval",
  "approved",
  "scheduled",
  "running",
  "paused",
  "completed",
  "rejected",
  "cancelled",
];

export type CampaignType = "sponsorship" | "banner" | "popup" | "video" | "text";
export const CAMPAIGN_TYPES: CampaignType[] = ["sponsorship", "banner", "popup", "video", "text"];
export type DeliveryMode = "even" | "asap";

export type TargetRuleType = "audience" | "department" | "category";
export type TargetMode = "include" | "exclude";

export interface CampaignPlacement {
  id?: number;
  placement_key: string;
  placement_name?: string;
  channel: Channel;
  start_at?: string | null;
  end_at?: string | null;
  status?: string;
}

export interface TargetRule {
  id?: number;
  rule_type: TargetRuleType;
  value: string;
  mode: TargetMode;
}

export interface CampaignStats {
  served: number;
  impressions: number;
  clicks: number;
  ctr: number;
}

export interface Campaign {
  id: number;
  advertiser: { id: number; company_name: string } | null;
  agreement: {
    id: number;
    agreement_number: string;
    title: string;
    agreement_status: AgreementStatus;
    payment_status: PaymentStatus;
  } | null;
  campaign_name: string;
  campaign_description: string | null;
  campaign_type: CampaignType;
  start_at: string;
  end_at: string;
  campaign_status: CampaignStatus;
  effective_status?: string | null;
  priority: number;
  delivery_mode: DeliveryMode;
  frequency_cap_daily: number | null;
  frequency_cap_total: number | null;
  cooldown_seconds: number | null;
  daily_limit: number | null;
  total_impression_target: number | null;
  total_click_target: number | null;
  agreement_exception_reason: string | null;
  payment_override_reason: string | null;
  payment_override_by?: number | { id: number; name: string } | null;
  rejection_reason: string | null;
  is_legacy: boolean;
  legacy_ad_id: number | null;
  placements: CampaignPlacement[];
  targeting: TargetRule[];
  creatives_count?: number;
  approved_creatives_count?: number;
  stats?: CampaignStats;
  approved_by?: number | { id: number; name: string } | null;
  approved_at?: string | null;
  created_by?: number | { id: number; name: string } | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface CampaignInput {
  advertiser_id: number;
  agreement_id?: number | null;
  agreement_exception_reason?: string | null;
  campaign_name: string;
  campaign_description?: string | null;
  campaign_type?: CampaignType;
  start_at: string;
  end_at: string;
  priority?: number;
  delivery_mode?: DeliveryMode;
  frequency_cap_daily?: number | null;
  frequency_cap_total?: number | null;
  cooldown_seconds?: number | null;
  daily_limit?: number | null;
  total_impression_target?: number | null;
  total_click_target?: number | null;
  placements: { placement_key: string; channel: Channel; start_at?: string | null; end_at?: string | null }[];
  targeting: { rule_type: TargetRuleType; value: string; mode: TargetMode }[];
}

export type CampaignSort = "created_at" | "start_at" | "end_at" | "priority" | "campaign_name";

export interface CampaignListParams {
  search?: string;
  status?: CampaignStatus | "";
  advertiser_id?: number | "";
  agreement_id?: number | "";
  channel?: Channel | "";
  from?: string;
  to?: string;
  sort?: CampaignSort;
  direction?: "asc" | "desc";
  page?: number;
  per_page?: number;
}

export interface EligibilityCheck {
  key: string;
  label: string;
  passed: boolean;
  detail?: string | null;
}

export interface Eligibility {
  eligible: boolean;
  checks: EligibilityCheck[];
}

export type CampaignAction =
  | "submit"
  | "approve"
  | "reject"
  | "activate"
  | "pause"
  | "resume"
  | "cancel"
  | "complete";

// ---------- Creatives ----------
export type CreativeStatus = "draft" | "pending_review" | "approved" | "rejected" | "archived";
export type CreativeMediaType = "image" | "video" | "text";

export interface Creative {
  id: number;
  campaign_id: number;
  campaign?: { id: number; campaign_name: string; advertiser?: { id: number; company_name: string } | null } | null;
  title: string;
  description: string | null;
  media_type: CreativeMediaType;
  media_url: string | null;
  thumbnail_url: string | null;
  click_url: string | null;
  call_to_action: string | null;
  alt_text: string | null;
  creative_status: CreativeStatus;
  approval_notes: string | null;
  replaces_creative_id: number | null;
  is_legacy: boolean;
  approved_by?: number | { id: number; name: string } | null;
  approved_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface CreativeInput {
  title: string;
  description?: string;
  media_type: CreativeMediaType;
  media?: File | null;
  thumbnail?: File | null;
  click_url?: string;
  call_to_action?: string;
  alt_text?: string;
}

// ---------- Placements ----------
export interface Placement {
  id: number;
  placement_key: string;
  placement_name: string;
  description: string | null;
  supported_channels: Channel[];
  supported_formats: string[];
  aspect_ratio: string | null;
  recommended_width: number | null;
  recommended_height: number | null;
  maximum_creatives: number | null;
  frequency_cap_daily: number | null;
  cooldown_seconds: number | null;
  is_active: boolean;
  priority: number;
  legacy_placement: string | null;
  active_campaigns_count?: number;
}

export interface PlacementInput {
  placement_name?: string;
  description?: string | null;
  is_active?: boolean;
  priority?: number;
  maximum_creatives?: number | null;
  frequency_cap_daily?: number | null;
  cooldown_seconds?: number | null;
}

// ---------- Audiences ----------
export interface AudienceOptions {
  audiences: { value: string; label: string }[];
  departments: { id: number; name: string }[];
  categories: { id: number; name: string; slug: string }[];
}

// ---------- Analytics ----------
export interface CampaignMini {
  id: number;
  campaign_name: string;
  campaign_status?: CampaignStatus;
  advertiser?: { id: number; company_name: string } | null;
  start_at?: string | null;
  end_at?: string | null;
}

export interface DashboardData {
  totals: {
    advertisers: number;
    active_agreements: number;
    active_campaigns: number;
    scheduled_campaigns: number;
    pending_approvals: { campaigns: number; creatives: number; agreements: number };
    served: number;
    impressions: number;
    clicks: number;
    dismissals: number;
    ctr: number;
  };
  ending_soon: CampaignMini[];
  by_advertiser: { advertiser_id: number; company_name: string; impressions: number; clicks: number; ctr: number }[];
  by_channel: { channel: Channel | string; served: number; impressions: number; clicks: number; ctr: number }[];
  by_placement: { placement_key: string; placement_name: string; impressions: number; clicks: number; ctr: number }[];
  daily: { date: string; served: number; impressions: number; clicks: number }[];
  legacy?: { impressions: number };
}

export interface CampaignAnalytics {
  campaign: CampaignMini;
  totals: {
    served: number;
    impressions: number;
    clicks: number;
    dismissals: number;
    ctr: number;
    unique_reach_estimated: number;
  };
  progress: {
    impressions_target: number | null;
    impressions_pct: number | null;
    clicks_target: number | null;
    clicks_pct: number | null;
    days_total: number;
    days_elapsed: number;
  };
  by_placement: { placement_key: string; placement_name?: string; impressions: number; clicks: number; ctr: number }[];
  by_channel: { channel: string; served?: number; impressions: number; clicks: number; ctr: number }[];
  by_creative: { creative_id: number; title?: string; impressions: number; clicks: number; ctr: number }[];
  daily: { date: string; served?: number; impressions: number; clicks: number }[];
}

export interface DateRange {
  from: string;
  to: string;
}

// ---------- Audit ----------
export interface AuditLogEntry {
  id: number;
  action: string;
  entity_type: string;
  entity_id: number;
  user: { id: number; name: string } | null;
  changes: Record<string, unknown> | null;
  reason: string | null;
  created_at: string;
}
