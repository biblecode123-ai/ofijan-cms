"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { AlertTriangle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { advertisersApi, agreementsApi } from "@/lib/ads-system/api";
import {
  DEFAULT_LOGO_LIMITS,
  checkLogoDimensions,
  checkLogoFile,
  readImageSize,
  titleSponsorsApi,
  type LogoLimits,
  type TitleSponsorConflict,
  type TitleSponsorInput,
  type TitleSponsorshipDetail,
} from "@/lib/ads-system/title-sponsor";
import type { Advertiser, Agreement } from "@/lib/ads-system/types";
import { Field, NativeSelect, errorMessage } from "./ads-ui";

interface FormValues {
  advertiser_id: string;
  agreement_id: string;
  sponsor_name: string;
  description: string;
  partnership_statement: string;
  website_url: string;
  cta_text: string;
  cta_url: string;
  logo_alt: string;
  start_date: string;
  end_date: string;
  internal_notes: string;
}

const HTTPS = /^https:\/\/[^\s/$.?#].[^\s]*$/i;
const httpsRule = {
  validate: (v: string) => !v.trim() || HTTPS.test(v.trim()) || "Use a full https:// address.",
};

function LogoInput({
  id,
  label,
  currentUrl,
  hint,
  limits,
  file,
  onFile,
  error,
  onError,
  onRemove,
}: {
  id: string;
  label: string;
  currentUrl: string | null;
  hint: string;
  limits: LogoLimits;
  file: File | null;
  onFile: (f: File | null) => void;
  error: string | null;
  onError: (e: string | null) => void;
  onRemove?: () => void;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const shown = preview ?? currentUrl;

  return (
    <Field label={label} htmlFor={id} error={error} hint={hint}>
      <div className="flex flex-wrap items-center gap-3">
        {shown && (
          <span className="flex h-14 w-32 items-center justify-center rounded border bg-white p-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={shown} alt={`${label} preview`} className="h-full w-full object-contain" />
          </span>
        )}
        <Input
          id={id}
          type="file"
          className="max-w-xs"
          accept={(limits.mimes.length ? limits.mimes : DEFAULT_LOGO_LIMITS.mimes).join(",")}
          onChange={async (e) => {
            const f = e.target.files?.[0] ?? null;
            if (!f) {
              onFile(null);
              onError(null);
              return;
            }
            const typeError = checkLogoFile(f, limits);
            if (typeError) {
              onFile(null);
              onError(typeError);
              e.target.value = "";
              return;
            }
            try {
              const { width, height } = await readImageSize(f);
              const sizeError = checkLogoDimensions(width, height, limits);
              onError(sizeError);
              onFile(sizeError ? null : f);
              if (sizeError) e.target.value = "";
            } catch (err) {
              onFile(null);
              onError(errorMessage(err, "The file could not be read as an image."));
              e.target.value = "";
            }
          }}
        />
        {onRemove && currentUrl && !file && (
          <Button type="button" variant="ghost" size="sm" onClick={onRemove}>
            Remove
          </Button>
        )}
      </div>
    </Field>
  );
}

/**
 * Create or edit a title sponsorship's details. On an existing one, saving
 * changes only the working copy: the website keeps the published version
 * until someone presses Publish.
 */
export function TitleSponsorForm({
  sponsorship,
  limits = DEFAULT_LOGO_LIMITS,
  onSaved,
}: {
  sponsorship?: TitleSponsorshipDetail | null;
  limits?: LogoLimits;
  onSaved?: (saved: TitleSponsorshipDetail) => void;
}) {
  const router = useRouter();
  const [advertisers, setAdvertisers] = useState<Advertiser[]>([]);
  const [agreements, setAgreements] = useState<Agreement[]>([]);
  const [logo, setLogo] = useState<File | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [logoDark, setLogoDark] = useState<File | null>(null);
  const [logoDarkError, setLogoDarkError] = useState<string | null>(null);
  const [removeDark, setRemoveDark] = useState(false);
  const [conflicts, setConflicts] = useState<TitleSponsorConflict[]>([]);

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<FormValues>({
    defaultValues: valuesFrom(sponsorship),
  });

  useEffect(() => {
    reset(valuesFrom(sponsorship));
    setLogo(null);
    setLogoDark(null);
    setRemoveDark(false);
  }, [sponsorship, reset]);

  useEffect(() => {
    advertisersApi
      .options()
      .then((list) => setAdvertisers(list.filter((a) => a.status !== "archived" || a.id === sponsorship?.advertiser_id)))
      .catch(() => setAdvertisers([]));
  }, [sponsorship?.advertiser_id]);

  const advertiserId = Number(watch("advertiser_id")) || 0;
  useEffect(() => {
    if (!advertiserId) {
      setAgreements([]);
      return;
    }
    agreementsApi
      .forAdvertiser(advertiserId)
      .then(setAgreements)
      .catch(() => setAgreements([]));
  }, [advertiserId]);

  // Fill name and website from the advertiser when starting a new one.
  const selectedAdvertiser = useMemo(() => advertisers.find((a) => a.id === advertiserId) ?? null, [advertisers, advertiserId]);
  const nameValue = watch("sponsor_name");
  const websiteValue = watch("website_url");
  useEffect(() => {
    if (sponsorship || !selectedAdvertiser) return;
    if (!nameValue) setValue("sponsor_name", selectedAdvertiser.company_name ?? "");
    if (!websiteValue && selectedAdvertiser.website_url?.startsWith("https://")) {
      setValue("website_url", selectedAdvertiser.website_url);
    }
    // Only when the advertiser changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAdvertiser, sponsorship]);

  // Warn about clashing dates while typing (publishing blocks them for real).
  const start = watch("start_date");
  const end = watch("end_date");
  useEffect(() => {
    if (!start || !end || end < start) {
      setConflicts([]);
      return;
    }
    const t = setTimeout(() => {
      titleSponsorsApi
        .checkDates(start, end, sponsorship?.id)
        .then((r) => setConflicts(r?.conflicts ?? []))
        .catch(() => setConflicts([]));
    }, 400);
    return () => clearTimeout(t);
  }, [start, end, sponsorship?.id]);

  const onSubmit = async (values: FormValues) => {
    if (logoError || logoDarkError) return;
    if (!sponsorship && !logo && !selectedAdvertiser?.logo_url) {
      setLogoError("Upload the sponsor's logo.");
      return;
    }
    const input: TitleSponsorInput = {
      advertiser_id: Number(values.advertiser_id),
      agreement_id: values.agreement_id ? Number(values.agreement_id) : "",
      sponsor_name: values.sponsor_name.trim(),
      description: values.description,
      partnership_statement: values.partnership_statement,
      website_url: values.website_url.trim(),
      cta_text: values.cta_text,
      cta_url: values.cta_url.trim(),
      logo_alt: values.logo_alt,
      start_date: values.start_date,
      end_date: values.end_date,
      internal_notes: values.internal_notes,
      logo,
      logo_dark: logoDark,
      ...(removeDark && !logoDark ? { remove_logo_dark: true } : {}),
    };
    try {
      const saved = sponsorship
        ? await titleSponsorsApi.update(sponsorship.id, input)
        : await titleSponsorsApi.create(input);
      if (sponsorship) {
        toast.success(
          sponsorship.publication_status === "draft"
            ? "Saved."
            : "Saved. The website keeps showing the published version until you publish.",
        );
        onSaved?.(saved);
      } else {
        toast.success("Title sponsor created. Set up its pages, preview it, then publish.");
        router.push(`/admin/ads/title-sponsor/${saved?.id ?? ""}`);
      }
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        for (const [field, messages] of Object.entries(err.errors)) {
          if (field === "logo") setLogoError(messages[0]);
          else if (field === "logo_dark") setLogoDarkError(messages[0]);
          else setError(field as keyof FormValues, { message: messages[0] });
        }
      }
      toast.error(errorMessage(err, "Couldn't save the title sponsor."));
    }
  };

  const changed = isDirty || !!logo || !!logoDark || removeDark;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <Card>
        <CardContent className="grid gap-4 pt-6 md:grid-cols-2">
          <Field label="Advertiser" htmlFor="advertiser_id" required error={errors.advertiser_id?.message}>
            <NativeSelect id="advertiser_id" {...register("advertiser_id", { required: "Choose the advertiser." })}>
              <option value="">Choose…</option>
              {advertisers.map((a) => (
                <option key={a.id} value={String(a.id)}>
                  {a.company_name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Agreement" htmlFor="agreement_id" error={errors.agreement_id?.message} hint="Optional. Links the sponsorship to its contract.">
            <NativeSelect id="agreement_id" {...register("agreement_id")} disabled={!advertiserId}>
              <option value="">None</option>
              {agreements.map((a) => (
                <option key={a.id} value={String(a.id)}>
                  {[a.agreement_number, a.title].filter(Boolean).join(" · ") || `Agreement ${a.id}`}
                </option>
              ))}
            </NativeSelect>
          </Field>

          <Field label="Sponsor name" htmlFor="sponsor_name" required error={errors.sponsor_name?.message} hint="Shown as “Presented by …”.">
            <Input id="sponsor_name" maxLength={191} {...register("sponsor_name", { required: "Add the sponsor name." })} />
          </Field>
          <Field label="Website" htmlFor="website_url" error={errors.website_url?.message} hint="The logo and name link here.">
            <Input id="website_url" placeholder="https://" {...register("website_url", httpsRule)} />
          </Field>

          <Field label="Short description" htmlFor="description" error={errors.description?.message} hint="Up to 500 characters. For admins and future use." className="md:col-span-2">
            <Textarea id="description" rows={2} maxLength={500} {...register("description")} />
          </Field>
          <Field label="Partnership statement" htmlFor="partnership_statement" error={errors.partnership_statement?.message} hint="The default line under the name, up to 300 characters. Each page can override it." className="md:col-span-2">
            <Textarea id="partnership_statement" rows={2} maxLength={300} {...register("partnership_statement")} />
          </Field>

          <Field label="Button text" htmlFor="cta_text" error={errors.cta_text?.message} hint="Optional, up to 60 characters.">
            <Input id="cta_text" maxLength={60} placeholder="Learn more" {...register("cta_text")} />
          </Field>
          <Field label="Button link" htmlFor="cta_url" error={errors.cta_url?.message} hint="Optional. The button shows only when this is set.">
            <Input id="cta_url" placeholder="https://" {...register("cta_url", httpsRule)} />
          </Field>

          <LogoInput
            id="logo"
            label="Logo"
            currentUrl={sponsorship?.logo_url ?? selectedAdvertiser?.logo_url ?? null}
            hint={`PNG, JPG or WEBP, up to ${Math.round(limits.max_kb / 1024)} MB, at least ${limits.min_width}×${limits.min_height} px. A wide logo on a transparent or white background works best.`}
            limits={limits}
            file={logo}
            onFile={setLogo}
            error={logoError}
            onError={setLogoError}
          />
          <LogoInput
            id="logo_dark"
            label="Dark background logo (optional)"
            currentUrl={removeDark ? null : sponsorship?.logo_dark_url ?? null}
            hint="Stored for dark backgrounds. The website is light today, so it uses the main logo."
            limits={limits}
            file={logoDark}
            onFile={(f) => {
              setLogoDark(f);
              if (f) setRemoveDark(false);
            }}
            error={logoDarkError}
            onError={setLogoDarkError}
            onRemove={sponsorship?.logo_dark_url ? () => setRemoveDark(true) : undefined}
          />
          <Field label="Logo description" htmlFor="logo_alt" error={errors.logo_alt?.message} hint="Read out by screen readers. Defaults to “[Sponsor] logo”.">
            <Input id="logo_alt" maxLength={191} {...register("logo_alt")} />
          </Field>
          <div className="hidden md:block" />

          <Field label="Start date" htmlFor="start_date" required error={errors.start_date?.message}>
            <Input id="start_date" type="date" {...register("start_date", { required: "Choose the start date." })} />
          </Field>
          <Field label="End date" htmlFor="end_date" required error={errors.end_date?.message} hint="Last day it shows (inclusive).">
            <Input
              id="end_date"
              type="date"
              min={start || undefined}
              {...register("end_date", {
                required: "Choose the end date.",
                validate: (v, all) => !v || !all.start_date || v >= all.start_date || "The end date must be on or after the start date.",
              })}
            />
          </Field>
          {conflicts.length > 0 && (
            <div role="alert" className="flex gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 md:col-span-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-medium">These dates overlap another title sponsor. You can save, but publishing will be blocked.</p>
                <ul className="mt-1 list-disc pl-5">
                  {conflicts.map((c) => (
                    <li key={c.id}>{c.message}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          <Field label="Internal notes" htmlFor="internal_notes" error={errors.internal_notes?.message} hint="Only admins see these. Never sent to the website." className="md:col-span-2">
            <Textarea id="internal_notes" rows={3} {...register("internal_notes")} />
          </Field>
        </CardContent>
        <CardFooter className="flex justify-end gap-2 border-t pt-4">
          {!sponsorship && (
            <Button type="button" variant="outline" onClick={() => router.back()} disabled={isSubmitting}>
              Cancel
            </Button>
          )}
          <Button type="submit" disabled={isSubmitting || (!!sponsorship && !changed)}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {sponsorship ? "Save changes" : "Create title sponsor"}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}

function valuesFrom(s?: TitleSponsorshipDetail | null): FormValues {
  return {
    advertiser_id: s?.advertiser_id ? String(s.advertiser_id) : "",
    agreement_id: s?.agreement_id ? String(s.agreement_id) : "",
    sponsor_name: s?.sponsor_name ?? "",
    description: s?.description ?? "",
    partnership_statement: s?.partnership_statement ?? "",
    website_url: s?.website_url ?? "",
    cta_text: s?.cta_text ?? "",
    cta_url: s?.cta_url ?? "",
    logo_alt: s?.logo_alt ?? "",
    start_date: s?.start_date ?? "",
    end_date: s?.end_date ?? "",
    internal_notes: s?.internal_notes ?? "",
  };
}
