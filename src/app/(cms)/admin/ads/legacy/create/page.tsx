"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, Film, ImagePlus, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { adApi, ApiError } from "@/lib/api";
import { bytesLabel, formatDate } from "@/lib/ads-system/format";
import {
  SIMPLE_FORMATS,
  SIMPLE_PLACEMENTS,
  emptySimpleAd,
  simpleAdPayload,
  validateSimpleAd,
  type SimpleAdErrors,
  type SimpleAdValues,
  type SimplePlacement,
} from "@/lib/ads-system/simple-ad";
import { cn } from "@/lib/utils";

interface Picked {
  file: File;
  url: string;
  kind: "image" | "video";
}

const INK = "text-[#1C1934] dark:text-[#ECEBF4]";
const SOFT = "text-[#5C5878] dark:text-[#A9A6BD]";
const RULE = "border-[#DEDCE8] dark:border-[#2E2A44]";

export default function CreateSimpleAdPage() {
  const router = useRouter();
  const [values, setValues] = useState<SimpleAdValues>(() => emptySimpleAd());
  const [picked, setPicked] = useState<Picked[]>([]);
  const [errors, setErrors] = useState<SimpleAdErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Revoke preview URLs when the page closes.
  const pickedRef = useRef(picked);
  pickedRef.current = picked;
  useEffect(() => () => pickedRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  const set = <K extends keyof SimpleAdValues>(key: K, value: SimpleAdValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const addFiles = (list: FileList | File[] | null) => {
    if (!list) return;
    const files = Array.from(list).filter((f) => f.type.startsWith("image/") || f.type.startsWith("video/"));
    if (!files.length) {
      setErrors((e) => ({ ...e, media: "Only images and videos can be uploaded." }));
      return;
    }
    const next = files.map((file) => ({ file, url: URL.createObjectURL(file), kind: file.type.startsWith("video/") ? ("video" as const) : ("image" as const) }));
    setPicked((prev) => {
      const all = [...prev, ...next];
      if (all.length > 1 && prev.length <= 1) setValues((v) => ({ ...v, is_slideshow: true }));
      return all;
    });
    setErrors((e) => ({ ...e, media: undefined }));
  };

  const removeFile = (index: number) => {
    setPicked((prev) => {
      URL.revokeObjectURL(prev[index].url);
      const rest = prev.filter((_, i) => i !== index);
      if (rest.length <= 1) setValues((v) => ({ ...v, is_slideshow: false }));
      return rest;
    });
  };

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const files = picked.map((p) => p.file);
    const found = validateSimpleAd(values, files);
    setErrors(found);
    if (Object.keys(found).length) {
      toast.error("Check the highlighted fields.");
      document.getElementById(`ad-${Object.keys(found)[0]}`)?.focus();
      return;
    }
    setSubmitting(true);
    try {
      await adApi.create(simpleAdPayload(values, files));
      toast.success(values.is_active ? "Ad published." : "Ad saved. It stays off until you switch it on.");
      router.push("/admin/ads/legacy");
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        const server: SimpleAdErrors = {};
        for (const [field, msgs] of Object.entries(err.errors)) {
          const key = field.startsWith("media") ? "media" : field === "slideshow_timer" ? "slide_seconds" : field;
          if (["title", "description", "start_date", "expiration_date", "media", "slide_seconds"].includes(key)) {
            server[key as keyof SimpleAdErrors] = msgs[0];
          }
        }
        setErrors(server);
      }
      toast.error(err instanceof Error && err.message ? err.message : "Couldn't save the ad.");
    } finally {
      setSubmitting(false);
    }
  };

  const placement = SIMPLE_PLACEMENTS.find((p) => p.value === values.placement)!;
  const slideshowPossible = picked.length > 1;

  return (
    <div className={cn("container max-w-7xl py-10", INK)}>
      <Link href="/admin/ads/legacy" className={cn("inline-flex items-center gap-1.5 rounded-sm text-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#594FB6]", SOFT)}>
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Simple ads
      </Link>
      <header className="mt-3 max-w-2xl">
        <h1 className="font-display text-[2.5rem] font-semibold leading-[1.05] tracking-[-0.02em]">New simple ad</h1>
        <p className={cn("mt-2 text-[0.95rem] leading-relaxed", SOFT)}>
          One banner that runs between two dates. For a sponsor with an agreement, approval and reports,{" "}
          <Link href="/admin/ads/campaigns/create" className="font-medium text-[#594FB6] underline underline-offset-4 dark:text-[#B3ACF0]">
            start a campaign
          </Link>{" "}
          instead.
        </p>
      </header>

      <form onSubmit={submit} noValidate className="mt-10 grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0 space-y-10">
          <Section title="What it says" id="sec-message">
            <Row label="Title" htmlFor="ad-title" error={errors.title} hint="Shown on the banner and in the ads list.">
              <Input id="ad-title" value={values.title} maxLength={255} onChange={(e) => set("title", e.target.value)} aria-invalid={!!errors.title} placeholder="Free GAT mock exam this Saturday" />
            </Row>
            <Row label="Description" htmlFor="ad-description" error={errors.description} hint="One or two sentences. Text-only ads show this in full.">
              <Textarea id="ad-description" rows={3} value={values.description} onChange={(e) => set("description", e.target.value)} aria-invalid={!!errors.description} />
            </Row>
            <Row label="Format" htmlFor="ad-format">
              <Segmented
                id="ad-format"
                name="ad_type"
                value={values.ad_type}
                options={SIMPLE_FORMATS}
                onChange={(v) => set("ad_type", v)}
              />
            </Row>
          </Section>

          {values.ad_type !== "text" && (
            <Section title="Images or video" id="sec-media" note="Several files rotate as a slideshow.">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  addFiles(e.dataTransfer.files);
                }}
                className={cn(
                  "flex flex-col items-start gap-3 rounded-md border border-dashed px-5 py-5 transition-colors sm:flex-row sm:items-center sm:justify-between",
                  dragging ? "border-[#594FB6] bg-[#EEECF8] dark:bg-[#252140]" : "border-[#B9B5D3] dark:border-[#4A4568]",
                  errors.media && "border-red-400",
                )}
              >
                <div>
                  <p className="text-sm font-medium">Drop files here, or choose them.</p>
                  <p className={cn("mt-0.5 text-xs", SOFT)}>
                    Best at {placement.size} for the {placement.label.toLowerCase()}. Images up to 10 MB, videos up to 50 MB.
                  </p>
                </div>
                <input ref={fileRef} id="ad-media" type="file" multiple accept="image/*,video/*" className="sr-only" onChange={(e) => {
                  addFiles(e.target.files);
                  e.target.value = "";
                }} />
                <Button type="button" variant="outline" onClick={() => fileRef.current?.click()} className="shrink-0">
                  <ImagePlus className="mr-2 h-4 w-4" aria-hidden />
                  Choose files
                </Button>
              </div>
              {errors.media && <p className="mt-2 text-xs text-red-600" role="alert">{errors.media}</p>}

              {picked.length > 0 && (
                <ul className="mt-4 divide-y divide-[#E6E4EE] dark:divide-[#2E2A44]" aria-label="Chosen files">
                  {picked.map((p, i) => (
                    <li key={p.url} className="flex items-center gap-3 py-2.5">
                      <span className="flex h-10 w-16 shrink-0 items-center justify-center overflow-hidden rounded-[4px] bg-[#E4E2EC] dark:bg-[#2A2740]">
                        {p.kind === "image" ? <img src={p.url} alt="" className="h-full w-full object-cover" /> : <Film className="h-4 w-4 text-[#5C5878]" aria-hidden />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm">{p.file.name}</span>
                        <span className={cn("text-xs tabular-nums", SOFT)}>
                          {picked.length > 1 ? `Slide ${i + 1}, ` : ""}
                          {p.kind}, {bytesLabel(p.file.size)}
                        </span>
                      </span>
                      <Button type="button" variant="ghost" size="icon" onClick={() => removeFile(i)} aria-label={`Remove ${p.file.name}`}>
                        <X className="h-4 w-4" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}

              {slideshowPossible && (
                <div className={cn("mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 border-t pt-5", RULE)}>
                  <label className="flex items-center gap-3 text-sm">
                    <Switch checked={values.is_slideshow} onCheckedChange={(on) => set("is_slideshow", on)} aria-label="Rotate the files as a slideshow" />
                    Rotate as a slideshow
                  </label>
                  {values.is_slideshow && (
                    <label htmlFor="ad-slide_seconds" className="flex items-center gap-2 text-sm">
                      Each slide for
                      <Input
                        id="ad-slide_seconds"
                        type="number"
                        min={1}
                        max={30}
                        step={1}
                        value={values.slide_seconds}
                        onChange={(e) => set("slide_seconds", Number(e.target.value))}
                        className="h-8 w-16 tabular-nums"
                        aria-invalid={!!errors.slide_seconds}
                      />
                      seconds
                    </label>
                  )}
                  {errors.slide_seconds && <p className="w-full text-xs text-red-600">{errors.slide_seconds}</p>}
                </div>
              )}
            </Section>
          )}

          <Section title="Where it appears" id="sec-where">
            <fieldset>
              <legend className="sr-only">Placement</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {SIMPLE_PLACEMENTS.map((p) => (
                  <PlacementOption key={p.value} option={p} checked={values.placement === p.value} onSelect={() => set("placement", p.value)} />
                ))}
              </div>
            </fieldset>
          </Section>

          <Section title="When it runs" id="sec-when">
            <div className="grid gap-5 sm:grid-cols-2">
              <Row label="Starts" htmlFor="ad-start_date" error={errors.start_date}>
                <Input id="ad-start_date" type="date" value={values.start_date} onChange={(e) => set("start_date", e.target.value)} aria-invalid={!!errors.start_date} />
              </Row>
              <Row label="Ends" htmlFor="ad-expiration_date" error={errors.expiration_date}>
                <Input id="ad-expiration_date" type="date" min={values.start_date} value={values.expiration_date} onChange={(e) => set("expiration_date", e.target.value)} aria-invalid={!!errors.expiration_date} />
              </Row>
            </div>
          </Section>
        </div>

        {/* Live preview and the one place to save. */}
        <aside className="lg:sticky lg:top-8 lg:self-start" aria-label="Preview and publish">
          <h2 className="font-display text-base font-semibold">Preview</h2>
          <p className={cn("mt-0.5 text-xs", SOFT)}>
            {placement.label}, as a visitor sees it.
          </p>
          <PagePreview placement={values.placement} ratio={placement.ratio} values={values} picked={picked} />

          <div className={cn("mt-6 border-t pt-5", RULE)}>
            <label className="flex items-start justify-between gap-4">
              <span>
                <span className="block text-sm font-medium">Show it from the start date</span>
                <span className={cn("block text-xs", SOFT)}>
                  {values.is_active
                    ? `Visitors see it ${formatDate(values.start_date, "d MMM")} to ${formatDate(values.expiration_date, "d MMM yyyy")}.`
                    : "Saved but switched off. Nobody sees it until you switch it on."}
                </span>
              </span>
              <Switch checked={values.is_active} onCheckedChange={(on) => set("is_active", on)} aria-label="Show it from the start date" />
            </label>
            <div className="mt-5 flex gap-2">
              <Button type="submit" disabled={submitting} className="flex-1 bg-[#594FB6] text-white hover:bg-[#4A41A0]">
                {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
                {values.is_active ? "Publish ad" : "Save ad"}
              </Button>
              <Button type="button" variant="outline" onClick={() => router.push("/admin/ads/legacy")} disabled={submitting}>
                Cancel
              </Button>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}

function Section({ title, id, note, children }: { title: string; id: string; note?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className={cn("border-t pt-6", RULE)}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id={id} className="font-display text-lg font-semibold tracking-[-0.01em]">
          {title}
        </h2>
        {note && <p className={cn("text-xs", SOFT)}>{note}</p>}
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

function Row({ label, htmlFor, hint, error, children }: { label: string; htmlFor: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium">
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-xs text-red-600" role="alert">{error}</p>
      ) : hint ? (
        <p className={cn("text-xs", SOFT)}>{hint}</p>
      ) : null}
    </div>
  );
}

function Segmented<T extends string>({ id, name, value, options, onChange }: { id: string; name: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div id={id} role="radiogroup" className="inline-flex flex-wrap rounded-md border border-[#D6D3E4] p-0.5 dark:border-[#3A3654]">
      {options.map((o) => (
        <label
          key={o.value}
          className={cn(
            "cursor-pointer rounded-[5px] px-3.5 py-1.5 text-sm transition-colors focus-within:ring-2 focus-within:ring-[#594FB6]",
            value === o.value ? "bg-[#1C1934] text-white dark:bg-[#ECEBF4] dark:text-[#1C1934]" : "text-[#5C5878] hover:text-[#1C1934] dark:text-[#A9A6BD] dark:hover:text-white",
          )}
        >
          <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="sr-only" />
          {o.label}
        </label>
      ))}
    </div>
  );
}

function PlacementOption({
  option,
  checked,
  onSelect,
}: {
  option: (typeof SIMPLE_PLACEMENTS)[number];
  checked: boolean;
  onSelect: () => void;
}) {
  const strip = option.ratio >= 3;
  return (
    <label
      className={cn(
        "flex cursor-pointer gap-3 rounded-md border px-3.5 py-3 transition-colors focus-within:ring-2 focus-within:ring-[#594FB6]",
        checked ? "border-[#594FB6] bg-[#F1EFFA] dark:bg-[#211D38]" : "border-[#DEDCE8] hover:border-[#B9B5D3] dark:border-[#2E2A44]",
      )}
    >
      <input type="radio" name="placement" value={option.value} checked={checked} onChange={onSelect} className="sr-only" />
      <span aria-hidden className="flex h-9 w-12 shrink-0 items-center justify-center">
        <span
          className={cn("block rounded-[2px]", checked ? "bg-[#594FB6]" : "bg-[#C8C5DB] dark:bg-[#4A4568]")}
          style={strip ? { width: 44, height: 44 / option.ratio } : { height: 26, width: 26 * option.ratio }}
        />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium">{option.label}</span>
        <span className={cn("block text-xs", SOFT)}>{option.hint}</span>
      </span>
    </label>
  );
}

/** A small page outline with the ad drawn where the chosen placement shows it. */
function PagePreview({ placement, ratio, values, picked }: { placement: SimplePlacement; ratio: number; values: SimpleAdValues; picked: Picked[] }) {
  const [slide, setSlide] = useState(0);
  const count = picked.length;
  const rotating = values.is_slideshow && count > 1;
  useEffect(() => {
    if (!rotating) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setSlide((s) => s + 1), Math.max(1, values.slide_seconds || 5) * 1000);
    return () => clearInterval(t);
  }, [rotating, values.slide_seconds]);
  const current = count ? picked[slide % count] : null;
  const titleId = useId();

  const ad = (
    <div className="relative w-full overflow-hidden rounded-[3px] bg-[#594FB6] text-white shadow-[0_1px_0_rgba(28,25,52,.08)]" style={{ aspectRatio: String(ratio) }} aria-labelledby={titleId}>
      {values.ad_type !== "text" && current ? (
        current.kind === "image" ? (
          <img src={current.url} alt="" className="h-full w-full object-cover" />
        ) : (
          <video src={current.url} className="h-full w-full object-cover" muted playsInline />
        )
      ) : (
        <div className={cn("flex h-full flex-col justify-center px-2.5", ratio >= 3 ? "py-0.5" : "py-3")}>
          <p id={titleId} className="truncate font-display text-[11px] font-semibold leading-tight">
            {values.title.trim() || "Your title"}
          </p>
          {ratio < 3 && <p className="mt-1 line-clamp-3 text-[10px] leading-snug text-white/80">{values.description.trim() || "Your description"}</p>}
        </div>
      )}
      {rotating && (
        <span className="absolute bottom-1 right-1.5 flex gap-0.5" aria-hidden>
          {picked.map((p, i) => (
            <span key={p.url} className={cn("h-1 rounded-full", i === slide % count ? "w-2.5 bg-white" : "w-1 bg-white/50")} />
          ))}
        </span>
      )}
    </div>
  );

  const lines = (n: number, cls = "") =>
    Array.from({ length: n }, (_, i) => (
      <span key={i} className={cn("block h-1.5 rounded-full bg-[#DEDCE8] dark:bg-[#34304A]", cls)} style={{ width: `${[92, 78, 85, 64, 88, 70][i % 6]}%` }} />
    ));

  return (
    <div className="mt-3 overflow-hidden rounded-md border border-[#DEDCE8] bg-white dark:border-[#2E2A44] dark:bg-[#15132A]">
      <div className="flex items-center justify-between border-b border-[#EDEBF3] px-3 py-2 dark:border-[#2E2A44]">
        <span className="font-display text-[11px] font-semibold">Ofijan</span>
        <span className="flex gap-2" aria-hidden>
          <span className="h-1.5 w-6 rounded-full bg-[#E6E4EE] dark:bg-[#34304A]" />
          <span className="h-1.5 w-6 rounded-full bg-[#E6E4EE] dark:bg-[#34304A]" />
          <span className="h-1.5 w-6 rounded-full bg-[#E6E4EE] dark:bg-[#34304A]" />
        </span>
      </div>
      <div className="relative h-[300px] px-3 pt-4">
        {placement === "sidebar" ? (
          <div className="grid grid-cols-[1fr_38%] gap-3">
            <div className="space-y-2">{lines(9)}</div>
            <div>{ad}</div>
          </div>
        ) : placement === "content" ? (
          <>
            <div className="space-y-2">{lines(12)}</div>
            <div className="absolute inset-0 flex items-center justify-center bg-[#1C1934]/35 px-10">
              <div className="w-full max-w-[220px]">{ad}</div>
            </div>
          </>
        ) : placement === "footer" ? (
          <>
            <div className="space-y-2">{lines(12)}</div>
            <div className="absolute inset-x-0 bottom-0 border-t border-[#DEDCE8] bg-white px-6 py-1.5 dark:border-[#2E2A44] dark:bg-[#15132A]">{ad}</div>
          </>
        ) : (
          <>
            <div className="space-y-2">{lines(7)}</div>
            <div className="mt-4">{ad}</div>
            <div className="absolute inset-x-0 bottom-0 h-14 bg-[#1C1934] dark:bg-black/40" aria-hidden />
          </>
        )}
      </div>
    </div>
  );
}
