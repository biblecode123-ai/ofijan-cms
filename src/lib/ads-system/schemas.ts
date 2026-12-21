/** Zod schemas and form helpers for the ads admin forms and campaign wizard. */
import { z } from "zod";
import type {
  AdvertiserInput,
  AgreementInput,
  AudienceOptions,
  Campaign,
  CampaignInput,
  Channel,
  CreativeMediaType,
  PaymentInput,
  Placement,
  TargetRule,
} from "./types";
import { fromLocalInput, toLocalInput } from "./format";

const optionalText = (max = 2000) => z.string().trim().max(max).optional().or(z.literal(""));

/** "" or a whole number ≥ 0 (kept as a string in the form). */
const optionalCount = (label: string, max = 100_000_000) =>
  z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) <= max), `${label} must be a whole number of 0 or more.`);

const httpsUrl = z
  .string()
  .trim()
  .refine((v) => v === "" || /^https:\/\/[^\s]+\.[^\s]+/i.test(v), "Use a full https:// link.");

const isoDate = (label: string) =>
  z.string().trim().min(1, `${label} is required.`).refine((v) => !Number.isNaN(new Date(v).getTime()), `${label} is not a valid date.`);

// ---------- Advertiser ----------
export const advertiserSchema = z.object({
  company_name: z.string().trim().min(1, "Company name is required.").max(255),
  contact_person: optionalText(255),
  email: z.string().trim().email("Enter a valid email address.").optional().or(z.literal("")),
  phone: optionalText(50),
  address: optionalText(500),
  website_url: z
    .string()
    .trim()
    .refine((v) => v === "" || /^https?:\/\/[^\s]+\.[^\s]+/i.test(v), "Use a full link starting with http:// or https://.")
    .optional(),
  industry: optionalText(255),
  status: z.enum(["active", "inactive", "archived"]),
  internal_notes: optionalText(5000),
});
export type AdvertiserFormValues = z.infer<typeof advertiserSchema>;

export function advertiserToInput(values: AdvertiserFormValues, logo?: File | null): AdvertiserInput {
  return {
    company_name: values.company_name.trim(),
    contact_person: values.contact_person ?? "",
    email: values.email ?? "",
    phone: values.phone ?? "",
    address: values.address ?? "",
    website_url: values.website_url ?? "",
    industry: values.industry ?? "",
    status: values.status,
    internal_notes: values.internal_notes ?? "",
    ...(logo ? { logo } : {}),
  };
}

// ---------- Agreement ----------
export const agreementSchema = z
  .object({
    advertiser_id: z.string().min(1, "Choose an advertiser."),
    agreement_number: optionalText(50),
    title: z.string().trim().min(1, "Title is required.").max(255),
    description: optionalText(5000),
    total_amount: z
      .string()
      .trim()
      .min(1, "Total amount is required.")
      .refine((v) => /^\d+(\.\d{1,2})?$/.test(v), "Enter an amount such as 25000 or 25000.50."),
    currency: z
      .string()
      .trim()
      .regex(/^[A-Za-z]{3}$/, "Currency is a 3-letter code such as ETB."),
    start_date: isoDate("Start date"),
    end_date: isoDate("End date"),
    payment_terms: optionalText(2000),
    channels: z.array(z.enum(["website", "android"])),
    placement_keys: z.array(z.string()),
    target_audience: optionalText(2000),
    deliverables: optionalText(5000),
    special_conditions: optionalText(5000),
    internal_notes: optionalText(5000),
    allow_exclusive: z.boolean(),
    agreement_status: z.enum(["draft", "pending"]).optional(),
  })
  .refine((v) => !v.start_date || !v.end_date || v.end_date >= v.start_date, {
    message: "End date must be on or after the start date.",
    path: ["end_date"],
  });
export type AgreementFormValues = z.infer<typeof agreementSchema>;

export function agreementToInput(values: AgreementFormValues, isCreate: boolean): AgreementInput {
  return {
    advertiser_id: Number(values.advertiser_id),
    ...(values.agreement_number ? { agreement_number: values.agreement_number.trim() } : {}),
    title: values.title.trim(),
    description: values.description ?? "",
    total_amount: Number(values.total_amount),
    currency: values.currency.toUpperCase(),
    start_date: values.start_date,
    end_date: values.end_date,
    payment_terms: values.payment_terms ?? "",
    channels: values.channels,
    placement_keys: values.placement_keys,
    target_audience: values.target_audience ?? "",
    deliverables: values.deliverables ?? "",
    special_conditions: values.special_conditions ?? "",
    internal_notes: values.internal_notes ?? "",
    allow_exclusive: values.allow_exclusive,
    ...(isCreate && values.agreement_status ? { agreement_status: values.agreement_status } : {}),
  };
}

// ---------- Payment ----------
export const paymentSchema = z.object({
  amount_due: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d+(\.\d{1,2})?$/.test(v), "Enter a valid amount."),
  amount_paid: z
    .string()
    .trim()
    .refine((v) => /^\d+(\.\d{1,2})?$/.test(v) && Number(v) > 0, "Amount paid must be more than 0."),
  currency: z.string().trim().regex(/^[A-Za-z]{3}$/, "Currency is a 3-letter code such as ETB."),
  payment_date: isoDate("Payment date"),
  payment_reference: optionalText(255),
  payment_method: optionalText(100),
  internal_notes: optionalText(2000),
});
export type PaymentFormValues = z.infer<typeof paymentSchema>;

export function paymentToInput(values: PaymentFormValues, receipt?: File | null): PaymentInput {
  return {
    ...(values.amount_due ? { amount_due: Number(values.amount_due) } : {}),
    amount_paid: Number(values.amount_paid),
    currency: values.currency.toUpperCase(),
    payment_date: values.payment_date,
    payment_reference: values.payment_reference ?? "",
    payment_method: values.payment_method ?? "",
    internal_notes: values.internal_notes ?? "",
    ...(receipt ? { receipt } : {}),
  };
}

export const RECEIPT_MAX_BYTES = 10 * 1024 * 1024;
export const CONTRACT_MAX_BYTES = 10 * 1024 * 1024;
export const CONTRACT_EXTENSIONS = ["pdf", "doc", "docx", "jpg", "jpeg", "png"];

export function validateContractFile(file: File): string | null {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!CONTRACT_EXTENSIONS.includes(ext)) return "Contract must be a PDF, Word document, JPG or PNG.";
  if (file.size > CONTRACT_MAX_BYTES) return "Contract file must be 10 MB or smaller.";
  return null;
}

// ---------- Creative ----------
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const VIDEO_MAX_BYTES = 50 * 1024 * 1024;
export const THUMBNAIL_MAX_BYTES = 2 * 1024 * 1024;
const IMAGE_EXT = ["jpg", "jpeg", "png", "webp", "gif"];
const VIDEO_EXT = ["mp4", "webm", "mov"];

/** Error message for a creative's media file, or null when it is fine. */
export function validateCreativeFile(file: File | null | undefined, mediaType: CreativeMediaType): string | null {
  if (mediaType === "text") return null;
  if (!file) return mediaType === "video" ? "Choose a video file." : "Choose an image file.";
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (mediaType === "image") {
    if (!IMAGE_EXT.includes(ext)) return "Image must be JPG, PNG, WEBP or GIF.";
    if (file.size > IMAGE_MAX_BYTES) return "Image must be 5 MB or smaller.";
  } else {
    if (!VIDEO_EXT.includes(ext)) return "Video must be MP4, WEBM or MOV.";
    if (file.size > VIDEO_MAX_BYTES) return "Video must be 50 MB or smaller.";
  }
  return null;
}

export function validateThumbnail(file: File | null | undefined): string | null {
  if (!file) return null;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!IMAGE_EXT.includes(ext)) return "Thumbnail must be JPG, PNG, WEBP or GIF.";
  if (file.size > THUMBNAIL_MAX_BYTES) return "Thumbnail must be 2 MB or smaller.";
  return null;
}

export const creativeSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(255),
  description: optionalText(2000),
  media_type: z.enum(["image", "video", "text"]),
  click_url: httpsUrl,
  call_to_action: optionalText(50),
  alt_text: optionalText(255),
});
export type CreativeFormValues = z.infer<typeof creativeSchema>;

// ---------- Campaign wizard ----------
export const WIZARD_STEPS = [
  { key: "advertiser", title: "Advertiser & agreement" },
  { key: "details", title: "Campaign details" },
  { key: "channels", title: "Channels" },
  { key: "placements", title: "Placements" },
  { key: "targeting", title: "Targeting" },
  { key: "schedule", title: "Schedule" },
  { key: "limits", title: "Frequency & limits" },
  { key: "creatives", title: "Creatives" },
  { key: "review", title: "Review" },
  { key: "submit", title: "Submit" },
] as const;
export type WizardStepKey = (typeof WIZARD_STEPS)[number]["key"];

/** Index of the last step that edits campaign fields; the campaign is saved after it. */
export const LAST_FORM_STEP = 6;

const targetRuleSchema = z.object({
  rule_type: z.enum(["audience", "department", "category"]),
  value: z.string().min(1),
  mode: z.enum(["include", "exclude"]),
});

const placementRowSchema = z.object({
  placement_key: z.string().min(1),
  channel: z.enum(["website", "android"]),
});

export const campaignStepSchemas = {
  advertiser: z
    .object({
      advertiser_id: z.string().min(1, "Choose an advertiser."),
      use_exception: z.boolean(),
      agreement_id: z.string(),
      agreement_exception_reason: z.string().trim().max(2000),
    })
    .superRefine((v, ctx) => {
      if (v.use_exception) {
        if (v.agreement_exception_reason.length < 5) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["agreement_exception_reason"],
            message: "Explain why this campaign runs without an agreement (at least 5 characters).",
          });
        }
      } else if (!v.agreement_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["agreement_id"],
          message: "Choose an agreement, or run the campaign as an exception with a reason.",
        });
      }
    }),
  details: z.object({
    campaign_name: z.string().trim().min(1, "Campaign name is required.").max(255),
    campaign_description: z.string().trim().max(5000),
    campaign_type: z.enum(["sponsorship", "banner", "popup", "video", "text"]),
    priority: z
      .string()
      .trim()
      .refine((v) => /^\d+$/.test(v) && Number(v) >= 0 && Number(v) <= 100, "Priority is a whole number from 0 to 100."),
    delivery_mode: z.enum(["even", "asap"]),
  }),
  channels: z.object({
    channels: z.array(z.enum(["website", "android"])).min(1, "Choose at least one channel."),
  }),
  placements: z.object({
    placements: z.array(placementRowSchema).min(1, "Choose at least one placement."),
  }),
  targeting: z.object({
    targeting: z.array(targetRuleSchema),
  }),
  schedule: z
    .object({
      start_at: z.string().min(1, "Start date and time is required."),
      end_at: z.string().min(1, "End date and time is required."),
    })
    .refine((v) => !v.start_at || !v.end_at || new Date(v.end_at).getTime() > new Date(v.start_at).getTime(), {
      message: "End must be after the start.",
      path: ["end_at"],
    }),
  limits: z.object({
    frequency_cap_daily: optionalCount("Daily frequency cap", 1000),
    frequency_cap_total: optionalCount("Total frequency cap", 100000),
    cooldown_seconds: optionalCount("Cooldown", 30 * 86400),
    daily_limit: optionalCount("Daily impression limit"),
    total_impression_target: optionalCount("Impression target"),
    total_click_target: optionalCount("Click target"),
  }),
};

export interface CampaignFormValues {
  advertiser_id: string;
  use_exception: boolean;
  agreement_id: string;
  agreement_exception_reason: string;
  campaign_name: string;
  campaign_description: string;
  campaign_type: "sponsorship" | "banner" | "popup" | "video" | "text";
  priority: string;
  delivery_mode: "even" | "asap";
  channels: Channel[];
  placements: { placement_key: string; channel: Channel }[];
  targeting: TargetRule[];
  start_at: string;
  end_at: string;
  frequency_cap_daily: string;
  frequency_cap_total: string;
  cooldown_seconds: string;
  daily_limit: string;
  total_impression_target: string;
  total_click_target: string;
}

export function emptyCampaignForm(now: Date = new Date()): CampaignFormValues {
  const start = new Date(now);
  start.setMinutes(0, 0, 0);
  start.setHours(start.getHours() + 1);
  const end = new Date(start.getTime() + 30 * 86400 * 1000);
  return {
    advertiser_id: "",
    use_exception: false,
    agreement_id: "",
    agreement_exception_reason: "",
    campaign_name: "",
    campaign_description: "",
    campaign_type: "sponsorship",
    priority: "50",
    delivery_mode: "even",
    channels: ["website"],
    placements: [],
    targeting: [],
    start_at: toLocalInput(start.toISOString()),
    end_at: toLocalInput(end.toISOString()),
    frequency_cap_daily: "",
    frequency_cap_total: "",
    cooldown_seconds: "",
    daily_limit: "",
    total_impression_target: "",
    total_click_target: "",
  };
}

const numOrNull = (v: string) => (v.trim() === "" ? null : Number(v));
const strOrEmpty = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v));

export function campaignToForm(c: Campaign): CampaignFormValues {
  const channels = Array.from(new Set((c.placements ?? []).map((p) => p.channel))) as Channel[];
  return {
    advertiser_id: c.advertiser ? String(c.advertiser.id) : "",
    use_exception: !c.agreement && !!c.agreement_exception_reason,
    agreement_id: c.agreement ? String(c.agreement.id) : "",
    agreement_exception_reason: c.agreement_exception_reason ?? "",
    campaign_name: c.campaign_name ?? "",
    campaign_description: c.campaign_description ?? "",
    campaign_type: c.campaign_type ?? "sponsorship",
    priority: strOrEmpty(c.priority ?? 50),
    delivery_mode: c.delivery_mode ?? "even",
    channels: channels.length ? channels : ["website"],
    placements: (c.placements ?? []).map((p) => ({ placement_key: p.placement_key, channel: p.channel })),
    targeting: (c.targeting ?? []).map((t) => ({ rule_type: t.rule_type, value: String(t.value), mode: t.mode })),
    start_at: toLocalInput(c.start_at),
    end_at: toLocalInput(c.end_at),
    frequency_cap_daily: strOrEmpty(c.frequency_cap_daily),
    frequency_cap_total: strOrEmpty(c.frequency_cap_total),
    cooldown_seconds: strOrEmpty(c.cooldown_seconds),
    daily_limit: strOrEmpty(c.daily_limit),
    total_impression_target: strOrEmpty(c.total_impression_target),
    total_click_target: strOrEmpty(c.total_click_target),
  };
}

export function formToCampaignInput(v: CampaignFormValues): CampaignInput {
  return {
    advertiser_id: Number(v.advertiser_id),
    agreement_id: v.use_exception || !v.agreement_id ? null : Number(v.agreement_id),
    agreement_exception_reason: v.use_exception ? v.agreement_exception_reason.trim() : null,
    campaign_name: v.campaign_name.trim(),
    campaign_description: v.campaign_description.trim() || null,
    campaign_type: v.campaign_type,
    start_at: fromLocalInput(v.start_at),
    end_at: fromLocalInput(v.end_at),
    priority: Number(v.priority),
    delivery_mode: v.delivery_mode,
    frequency_cap_daily: numOrNull(v.frequency_cap_daily),
    frequency_cap_total: numOrNull(v.frequency_cap_total),
    cooldown_seconds: numOrNull(v.cooldown_seconds),
    daily_limit: numOrNull(v.daily_limit),
    total_impression_target: numOrNull(v.total_impression_target),
    total_click_target: numOrNull(v.total_click_target),
    // Only placements on a chosen channel are sent.
    placements: v.placements.filter((p) => v.channels.includes(p.channel)),
    targeting: v.targeting.map((t) => ({ rule_type: t.rule_type, value: String(t.value), mode: t.mode })),
  };
}

/** Field errors for one wizard step ({} when the step is valid). */
export function validateCampaignStep(step: WizardStepKey, values: CampaignFormValues): Record<string, string> {
  const schema = (campaignStepSchemas as Record<string, z.ZodTypeAny>)[step];
  if (!schema) return {};
  const result = schema.safeParse(values);
  if (result.success) return {};
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.length ? String(issue.path[0]) : "_form";
    if (!errors[key]) errors[key] = issue.message;
  }
  return errors;
}

/** Errors across every form step, keyed by step. */
export function validateCampaignForm(values: CampaignFormValues): Partial<Record<WizardStepKey, Record<string, string>>> {
  const out: Partial<Record<WizardStepKey, Record<string, string>>> = {};
  for (const step of WIZARD_STEPS.slice(0, LAST_FORM_STEP + 1)) {
    const e = validateCampaignStep(step.key, values);
    if (Object.keys(e).length) out[step.key] = e;
  }
  return out;
}

/** Placement + channel pairs that can be chosen for the selected channels. */
export function placementChoices(placements: Placement[], channels: Channel[]): { placement: Placement; channel: Channel }[] {
  const out: { placement: Placement; channel: Channel }[] = [];
  for (const channel of channels) {
    for (const placement of placements) {
      if ((placement.supported_channels ?? []).includes(channel)) out.push({ placement, channel });
    }
  }
  return out;
}

/**
 * Include rules for every exam category whose slug contains the keyword
 * ("exit" → Exit Exam, "gat" → GAT). Rules already present are not repeated.
 */
export function presetCategoryRules(
  categories: AudienceOptions["categories"],
  keyword: "exit" | "gat",
  existing: TargetRule[] = [],
): TargetRule[] {
  const matches = categories.filter((c) => (c.slug ?? "").toLowerCase().includes(keyword));
  const next = [...existing];
  for (const c of matches) {
    const value = c.slug || String(c.id);
    if (!next.some((r) => r.rule_type === "category" && r.value === value && r.mode === "include")) {
      next.push({ rule_type: "category", value, mode: "include" });
    }
  }
  return next;
}

// ---------- Placement edit ----------
export interface PlacementEditValues {
  placement_name: string;
  description: string;
  priority: string;
  maximum_creatives: string;
  frequency_cap_daily: string;
  cooldown_seconds: string;
}

const wholeOrEmpty = (v: string) => v.trim() === "" || /^\d+$/.test(v.trim());

export function validatePlacementEdit(v: PlacementEditValues): Record<string, string> {
  const e: Record<string, string> = {};
  if (!v.placement_name.trim()) e.placement_name = "Name is required.";
  if (!/^\d+$/.test(v.priority.trim()) || Number(v.priority) > 100) e.priority = "Priority is a whole number from 0 to 100.";
  if (!wholeOrEmpty(v.maximum_creatives)) e.maximum_creatives = "Use a whole number.";
  if (!wholeOrEmpty(v.frequency_cap_daily)) e.frequency_cap_daily = "Use a whole number.";
  if (!wholeOrEmpty(v.cooldown_seconds)) e.cooldown_seconds = "Use a whole number of seconds.";
  return e;
}

