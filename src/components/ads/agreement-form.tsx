"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { advertisersApi, agreementsApi, placementsApi } from "@/lib/ads-system/api";
import { agreementSchema, agreementToInput, type AgreementFormValues } from "@/lib/ads-system/schemas";
import { humanize } from "@/lib/ads-system/format";
import { CHANNELS, type Advertiser, type Agreement, type Channel, type Placement } from "@/lib/ads-system/types";
import { CheckboxPill, Field, NativeSelect, errorMessage } from "./ads-ui";

function dateOnly(v: string | null | undefined): string {
  return v ? v.slice(0, 10) : "";
}

export function AgreementForm({ agreement, defaultAdvertiserId }: { agreement?: Agreement | null; defaultAdvertiserId?: string }) {
  const router = useRouter();
  const [advertisers, setAdvertisers] = useState<Advertiser[]>([]);
  const [placements, setPlacements] = useState<Placement[]>([]);
  const [optionsError, setOptionsError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AgreementFormValues>({
    resolver: zodResolver(agreementSchema),
    defaultValues: {
      advertiser_id: agreement ? String(agreement.advertiser_id) : defaultAdvertiserId ?? "",
      agreement_number: agreement?.agreement_number ?? "",
      title: agreement?.title ?? "",
      description: agreement?.description ?? "",
      total_amount: agreement ? String(agreement.total_amount ?? "") : "",
      currency: agreement?.currency ?? "ETB",
      start_date: dateOnly(agreement?.start_date),
      end_date: dateOnly(agreement?.end_date),
      payment_terms: agreement?.payment_terms ?? "",
      channels: agreement?.channels ?? ["website"],
      placement_keys: agreement?.placement_keys ?? [],
      target_audience: agreement?.target_audience ?? "",
      deliverables: agreement?.deliverables ?? "",
      special_conditions: agreement?.special_conditions ?? "",
      internal_notes: agreement?.internal_notes ?? "",
      allow_exclusive: agreement?.allow_exclusive ?? false,
      agreement_status: agreement ? undefined : "draft",
    },
  });

  useEffect(() => {
    let alive = true;
    Promise.all([advertisersApi.options(), placementsApi.list()])
      .then(([a, p]) => {
        if (!alive) return;
        setAdvertisers(a);
        setPlacements(p);
      })
      .catch((err) => alive && setOptionsError(errorMessage(err, "Couldn't load advertisers and placements.")));
    return () => {
      alive = false;
    };
  }, []);

  // Re-apply the chosen advertiser once its <option> exists (the list loads after the form).
  useEffect(() => {
    if (advertisers.length) setValue("advertiser_id", getValues("advertiser_id"));
  }, [advertisers, getValues, setValue]);

  const channels = watch("channels");
  const placementKeys = watch("placement_keys");
  const allowExclusive = watch("allow_exclusive");

  const toggleChannel = (c: Channel, on: boolean) => {
    const next = on ? Array.from(new Set([...channels, c])) : channels.filter((x) => x !== c);
    setValue("channels", next, { shouldDirty: true });
  };
  const togglePlacement = (key: string, on: boolean) => {
    const next = on ? Array.from(new Set([...placementKeys, key])) : placementKeys.filter((x) => x !== key);
    setValue("placement_keys", next, { shouldDirty: true });
  };

  const visiblePlacements = placements.filter(
    (p) => channels.length === 0 || p.supported_channels.some((c) => channels.includes(c)) || placementKeys.includes(p.placement_key),
  );

  const onSubmit = async (values: AgreementFormValues) => {
    try {
      const input = agreementToInput(values, !agreement);
      const saved = agreement ? await agreementsApi.update(agreement.id, input) : await agreementsApi.create(input);
      toast.success(agreement ? "Agreement saved." : "Agreement created.");
      router.push(`/admin/ads/agreements/${saved?.id ?? agreement?.id ?? ""}`);
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        for (const [field, messages] of Object.entries(err.errors)) {
          setError(field.split(".")[0] as keyof AgreementFormValues, { message: messages[0] });
        }
      }
      toast.error(errorMessage(err, "Couldn't save the agreement."));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
      {optionsError && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{optionsError}</p>}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Agreement</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <Field label="Advertiser" htmlFor="advertiser_id" required error={errors.advertiser_id?.message}>
            {agreement ? (
              <>
                <input type="hidden" {...register("advertiser_id")} />
                <Input id="advertiser_id" readOnly value={agreement.advertiser?.company_name ?? `Advertiser #${agreement.advertiser_id}`} />
              </>
            ) : (
              <NativeSelect id="advertiser_id" {...register("advertiser_id")}>
                <option value="">Choose an advertiser…</option>
                {advertisers
                  .filter((a) => a.status !== "archived")
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.company_name}
                    </option>
                  ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="Agreement number" htmlFor="agreement_number" error={errors.agreement_number?.message} hint="Leave empty to number it automatically (OFJ-AD-YYYY-0001).">
            <Input id="agreement_number" {...register("agreement_number")} />
          </Field>
          <Field label="Title" htmlFor="title" required error={errors.title?.message} className="md:col-span-2">
            <Input id="title" {...register("title")} />
          </Field>
          <Field label="Description" htmlFor="description" error={errors.description?.message} className="md:col-span-2">
            <Textarea id="description" rows={3} {...register("description")} />
          </Field>
          <Field label="Total amount" htmlFor="total_amount" required error={errors.total_amount?.message}>
            <Input id="total_amount" inputMode="decimal" {...register("total_amount")} />
          </Field>
          <Field label="Currency" htmlFor="currency" required error={errors.currency?.message}>
            <Input id="currency" maxLength={3} className="uppercase" {...register("currency")} />
          </Field>
          <Field label="Start date" htmlFor="start_date" required error={errors.start_date?.message}>
            <Input id="start_date" type="date" {...register("start_date")} />
          </Field>
          <Field label="End date" htmlFor="end_date" required error={errors.end_date?.message}>
            <Input id="end_date" type="date" {...register("end_date")} />
          </Field>
          {!agreement && (
            <Field label="Initial status" htmlFor="agreement_status">
              <NativeSelect id="agreement_status" {...register("agreement_status")}>
                <option value="draft">Draft</option>
                <option value="pending">Pending approval</option>
              </NativeSelect>
            </Field>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Channels and placements</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <p className="mb-2 text-sm font-medium">Channels</p>
            <div className="flex flex-wrap gap-2">
              {CHANNELS.map((c) => (
                <CheckboxPill key={c} label={humanize(c)} checked={channels.includes(c)} onChange={(on) => toggleChannel(c, on)} />
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-medium">Placements</p>
            {visiblePlacements.length === 0 ? (
              <p className="text-sm text-muted-foreground">No placements available for the chosen channels.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {visiblePlacements.map((p) => (
                  <CheckboxPill
                    key={p.placement_key}
                    label={p.placement_name}
                    hint={`${p.supported_channels.map(humanize).join(", ")} · ${p.aspect_ratio ?? ""}${p.is_active ? "" : " · inactive"}`}
                    checked={placementKeys.includes(p.placement_key)}
                    onChange={(on) => togglePlacement(p.placement_key, on)}
                  />
                ))}
              </div>
            )}
          </div>
          <CheckboxPill
            label="Allow exclusive placement"
            hint="The advertiser may be the only sponsor in the agreed placements."
            checked={allowExclusive}
            onChange={(on) => setValue("allow_exclusive", on, { shouldDirty: true })}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Terms</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <Field label="Payment terms" htmlFor="payment_terms" error={errors.payment_terms?.message}>
            <Textarea id="payment_terms" rows={3} {...register("payment_terms")} />
          </Field>
          <Field label="Target audience" htmlFor="target_audience" error={errors.target_audience?.message}>
            <Textarea id="target_audience" rows={3} {...register("target_audience")} />
          </Field>
          <Field label="Deliverables" htmlFor="deliverables" error={errors.deliverables?.message}>
            <Textarea id="deliverables" rows={3} {...register("deliverables")} />
          </Field>
          <Field label="Special conditions" htmlFor="special_conditions" error={errors.special_conditions?.message}>
            <Textarea id="special_conditions" rows={3} {...register("special_conditions")} />
          </Field>
          <Field label="Internal notes" htmlFor="internal_notes" error={errors.internal_notes?.message} hint="Only visible to admins." className="md:col-span-2">
            <Textarea id="internal_notes" rows={3} {...register("internal_notes")} />
          </Field>
        </CardContent>
        <CardFooter className="flex justify-end gap-2 border-t pt-4">
          <Button type="button" variant="outline" onClick={() => router.back()} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {agreement ? "Save changes" : "Create agreement"}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
