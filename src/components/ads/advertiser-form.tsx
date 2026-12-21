"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { advertisersApi } from "@/lib/ads-system/api";
import { advertiserSchema, advertiserToInput, type AdvertiserFormValues } from "@/lib/ads-system/schemas";
import type { Advertiser } from "@/lib/ads-system/types";
import { Field, NativeSelect, errorMessage } from "./ads-ui";

const LOGO_MAX = 2 * 1024 * 1024;

export function AdvertiserForm({ advertiser }: { advertiser?: Advertiser | null }) {
  const router = useRouter();
  const [logo, setLogo] = useState<File | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(advertiser?.logo_url ?? null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AdvertiserFormValues>({
    resolver: zodResolver(advertiserSchema),
    defaultValues: {
      company_name: advertiser?.company_name ?? "",
      contact_person: advertiser?.contact_person ?? "",
      email: advertiser?.email ?? "",
      phone: advertiser?.phone ?? "",
      address: advertiser?.address ?? "",
      website_url: advertiser?.website_url ?? "",
      industry: advertiser?.industry ?? "",
      status: advertiser?.status ?? "active",
      internal_notes: advertiser?.internal_notes ?? "",
    },
  });

  useEffect(() => {
    if (!logo) return;
    const url = URL.createObjectURL(logo);
    setLogoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [logo]);

  const onSubmit = async (values: AdvertiserFormValues) => {
    if (logoError) return;
    try {
      const input = advertiserToInput(values, logo);
      const saved = advertiser ? await advertisersApi.update(advertiser.id, input) : await advertisersApi.create(input);
      toast.success(advertiser ? "Advertiser saved." : "Advertiser created.");
      router.push(`/admin/ads/advertisers/${saved?.id ?? advertiser?.id ?? ""}`);
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        for (const [field, messages] of Object.entries(err.errors)) {
          if (field === "logo") setLogoError(messages[0]);
          else setError(field as keyof AdvertiserFormValues, { message: messages[0] });
        }
      }
      toast.error(errorMessage(err, "Couldn't save the advertiser."));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <Card>
        <CardContent className="grid gap-4 pt-6 md:grid-cols-2">
          <Field label="Company name" htmlFor="company_name" required error={errors.company_name?.message}>
            <Input id="company_name" {...register("company_name")} maxLength={255} />
          </Field>
          <Field label="Industry" htmlFor="industry" error={errors.industry?.message}>
            <Input id="industry" {...register("industry")} placeholder="Education, banking, telecom…" />
          </Field>
          <Field label="Contact person" htmlFor="contact_person" error={errors.contact_person?.message}>
            <Input id="contact_person" {...register("contact_person")} />
          </Field>
          <Field label="Email" htmlFor="email" error={errors.email?.message}>
            <Input id="email" type="email" {...register("email")} />
          </Field>
          <Field label="Phone" htmlFor="phone" error={errors.phone?.message}>
            <Input id="phone" {...register("phone")} />
          </Field>
          <Field label="Website" htmlFor="website_url" error={errors.website_url?.message}>
            <Input id="website_url" {...register("website_url")} placeholder="https://" />
          </Field>
          <Field label="Address" htmlFor="address" error={errors.address?.message} className="md:col-span-2">
            <Input id="address" {...register("address")} />
          </Field>
          <Field label="Status" htmlFor="status" error={errors.status?.message}>
            <NativeSelect id="status" {...register("status")}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="archived">Archived</option>
            </NativeSelect>
          </Field>
          <Field label="Logo" htmlFor="logo" error={logoError} hint="PNG, JPG or WEBP, up to 2 MB.">
            <div className="flex items-center gap-3">
              {logoPreview && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoPreview} alt="Logo preview" className="h-12 w-12 rounded border object-contain" />
              )}
              <Input
                id="logo"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  setLogoError(f && f.size > LOGO_MAX ? "Logo must be 2 MB or smaller." : f && !f.type.startsWith("image/") ? "Logo must be an image." : null);
                  setLogo(f);
                }}
              />
            </div>
          </Field>
          <Field label="Internal notes" htmlFor="internal_notes" error={errors.internal_notes?.message} hint="Only visible to admins." className="md:col-span-2">
            <Textarea id="internal_notes" rows={4} {...register("internal_notes")} />
          </Field>
        </CardContent>
        <CardFooter className="flex justify-end gap-2 border-t pt-4">
          <Button type="button" variant="outline" onClick={() => router.back()} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {advertiser ? "Save changes" : "Create advertiser"}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
