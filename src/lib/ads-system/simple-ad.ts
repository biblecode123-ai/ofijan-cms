/**
 * The "simple ad" form (legacy /ads): one banner with dates, no advertiser,
 * agreement or approval. Options, defaults and validation, kept pure.
 */
import { addDays, format } from "date-fns";

export type SimplePlacement = "header" | "footer" | "sidebar" | "content";
export type SimpleFormat = "banner" | "video" | "popup" | "text";

/**
 * Where each legacy placement really appears on the website (see
 * config/ads.php legacy_placement_map on the backend). The old form called
 * "header" a global header, but it is delivered to the banner above the footer.
 */
export const SIMPLE_PLACEMENTS: {
  value: SimplePlacement;
  label: string;
  hint: string;
  ratio: number;
  size: string;
}[] = [
  { value: "header", label: "Site banner", hint: "Wide banner above the footer on every page.", ratio: 8, size: "1200 × 150 px" },
  { value: "footer", label: "Bottom bar", hint: "Thin bar fixed to the bottom of the screen.", ratio: 8, size: "728 × 90 px" },
  { value: "sidebar", label: "Blog sidebar", hint: "Card next to blog posts.", ratio: 1.2, size: "300 × 250 px" },
  { value: "content", label: "Popup and floating card", hint: "Opens over the page, at most once a day per visitor.", ratio: 4 / 3, size: "800 × 600 px" },
];

export const SIMPLE_FORMATS: { value: SimpleFormat; label: string }[] = [
  { value: "banner", label: "Image" },
  { value: "video", label: "Video" },
  { value: "popup", label: "Popup" },
  { value: "text", label: "Text only" },
];

export const IMAGE_MAX_BYTES = 10 * 1024 * 1024;
export const VIDEO_MAX_BYTES = 50 * 1024 * 1024;

export interface SimpleAdValues {
  title: string;
  description: string;
  ad_type: SimpleFormat;
  placement: SimplePlacement;
  start_date: string;
  expiration_date: string;
  is_active: boolean;
  is_slideshow: boolean;
  /** Seconds per slide in the form; sent to the API as milliseconds. */
  slide_seconds: number;
}

/** Today and 30 days from today, as local calendar dates. */
export function emptySimpleAd(today: Date = new Date()): SimpleAdValues {
  return {
    title: "",
    description: "",
    ad_type: "banner",
    placement: "header",
    start_date: format(today, "yyyy-MM-dd"),
    expiration_date: format(addDays(today, 30), "yyyy-MM-dd"),
    is_active: true,
    is_slideshow: false,
    slide_seconds: 5,
  };
}

export type SimpleAdErrors = Partial<Record<"title" | "description" | "start_date" | "expiration_date" | "media" | "slide_seconds", string>>;

export function validateSimpleAd(v: SimpleAdValues, files: Pick<File, "size" | "type" | "name">[]): SimpleAdErrors {
  const e: SimpleAdErrors = {};
  if (!v.title.trim()) e.title = "Add a title.";
  else if (v.title.trim().length > 255) e.title = "Keep the title under 255 characters.";
  if (!v.description.trim()) e.description = "Add a short description.";
  if (!v.start_date) e.start_date = "Choose a start date.";
  if (!v.expiration_date) e.expiration_date = "Choose an end date.";
  else if (v.start_date && v.expiration_date < v.start_date) e.expiration_date = "The end date can't be before the start date.";
  const tooBig = files.find((f) => f.size > (f.type.startsWith("video/") ? VIDEO_MAX_BYTES : IMAGE_MAX_BYTES));
  if (tooBig) e.media = `${tooBig.name} is too large. Images can be up to 10 MB, videos up to 50 MB.`;
  else if (files.some((f) => !f.type.startsWith("image/") && !f.type.startsWith("video/"))) e.media = "Only images and videos can be uploaded.";
  if (v.is_slideshow && (!Number.isFinite(v.slide_seconds) || v.slide_seconds < 1 || v.slide_seconds > 30)) {
    e.slide_seconds = "Use 1 to 30 seconds.";
  }
  return e;
}

/** Payload for adApi.create (multipart). */
export function simpleAdPayload(v: SimpleAdValues, files: File[]) {
  const slideshow = v.is_slideshow && files.length > 1;
  return {
    title: v.title.trim(),
    description: v.description.trim(),
    ad_type: v.ad_type,
    placement: v.placement,
    start_date: v.start_date,
    expiration_date: v.expiration_date,
    is_active: v.is_active,
    is_slideshow: slideshow,
    slideshow_timer: Math.round(Math.min(30, Math.max(1, v.slide_seconds || 5)) * 1000),
    media: files,
  };
}
