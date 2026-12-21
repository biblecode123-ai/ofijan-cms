"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { campaignsApi, creativesApi } from "@/lib/ads-system/api";
import {
  creativeSchema,
  validateCreativeFile,
  validateThumbnail,
  type CreativeFormValues,
} from "@/lib/ads-system/schemas";
import type { Creative, CreativeInput, CreativeMediaType, Placement } from "@/lib/ads-system/types";
import { Field, NativeSelect, errorMessage } from "./ads-ui";
import { CreativePreview } from "./creative-preview";

type Mode = "create" | "edit" | "replace";

const EMPTY: CreativeFormValues = {
  title: "",
  description: "",
  media_type: "image",
  click_url: "",
  call_to_action: "",
  alt_text: "",
};

export function CreativeFormDialog({
  open,
  onOpenChange,
  mode,
  campaignId,
  creative,
  websitePlacement,
  androidPlacement,
  sponsorName,
  channels,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: Mode;
  campaignId?: number;
  creative?: Creative | null;
  websitePlacement?: Placement | null;
  androidPlacement?: Placement | null;
  sponsorName?: string | null;
  channels?: readonly string[] | null;
  onSaved: (creative: Creative) => void;
}) {
  const [values, setValues] = useState<CreativeFormValues>(EMPTY);
  const [media, setMedia] = useState<File | null>(null);
  const [thumbnail, setThumbnail] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setValues(
      creative
        ? {
            title: creative.title ?? "",
            description: creative.description ?? "",
            media_type: creative.media_type ?? "image",
            click_url: creative.click_url ?? "",
            call_to_action: creative.call_to_action ?? "",
            alt_text: creative.alt_text ?? "",
          }
        : EMPTY,
    );
    setMedia(null);
    setThumbnail(null);
    setErrors({});
    setPending(false);
  }, [open, creative]);

  useEffect(() => {
    if (!media) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(media);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [media]);

  const set = <K extends keyof CreativeFormValues>(key: K, value: CreativeFormValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => ({ ...e, [key]: "" }));
  };

  const previewCreative = useMemo(
    () => ({
      title: values.title || "Creative title",
      description: values.description || null,
      media_type: values.media_type,
      media_url: previewUrl ?? (mode !== "replace" || !media ? creative?.media_url ?? null : null),
      thumbnail_url: creative?.thumbnail_url ?? null,
      alt_text: values.alt_text || null,
      call_to_action: values.call_to_action || null,
    }),
    [values, previewUrl, creative, mode, media],
  );

  const submit = async () => {
    const parsed = creativeSchema.safeParse(values);
    const next: Record<string, string> = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const k = String(issue.path[0] ?? "_form");
        if (!next[k]) next[k] = issue.message;
      }
    }
    // A media file is needed for image/video, except when editing and keeping the current file.
    const keepsExisting = mode === "edit" && !!creative?.media_url && !media && creative.media_type === values.media_type;
    const mediaError = keepsExisting ? null : validateCreativeFile(media, values.media_type);
    if (mediaError) next.media = mediaError;
    const thumbError = validateThumbnail(thumbnail);
    if (thumbError) next.thumbnail = thumbError;
    if (Object.values(next).some(Boolean)) {
      setErrors(next);
      return;
    }

    const input: CreativeInput = {
      title: values.title.trim(),
      description: values.description ?? "",
      media_type: values.media_type,
      click_url: values.click_url ?? "",
      call_to_action: values.call_to_action ?? "",
      alt_text: values.alt_text ?? "",
      ...(media && values.media_type !== "text" ? { media } : {}),
      ...(thumbnail ? { thumbnail } : {}),
    };

    setPending(true);
    try {
      let saved: Creative;
      if (mode === "create") {
        if (!campaignId) throw new Error("Save the campaign before adding creatives.");
        saved = await campaignsApi.addCreative(campaignId, input);
        toast.success("Creative uploaded as a draft. Send it for review when it is ready.");
      } else if (mode === "replace") {
        saved = await creativesApi.replace(creative!.id, input);
        toast.success("Replacement uploaded. The current creative stays live until the new one is approved.");
      } else {
        saved = await creativesApi.update(creative!.id, input);
        toast.success("Creative updated.");
      }
      onSaved(saved);
      onOpenChange(false);
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't save the creative."));
    } finally {
      setPending(false);
    }
  };

  const titles: Record<Mode, string> = {
    create: "Upload creative",
    edit: "Edit creative",
    replace: "Replace creative",
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !pending && onOpenChange(v)}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{titles[mode]}</DialogTitle>
          <DialogDescription>
            {mode === "replace"
              ? "The new version goes to review. The current creative keeps running until the replacement is approved."
              : "Images: JPG, PNG, WEBP or GIF up to 5 MB. Videos: MP4, WEBM or MOV up to 50 MB."}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Title" htmlFor="creative-title" required error={errors.title}>
            <Input id="creative-title" value={values.title} onChange={(e) => set("title", e.target.value)} maxLength={255} />
          </Field>
          <Field label="Media type" htmlFor="creative-media-type" required>
            <NativeSelect
              id="creative-media-type"
              value={values.media_type}
              onChange={(e) => set("media_type", e.target.value as CreativeMediaType)}
            >
              <option value="image">Image</option>
              <option value="video">Video</option>
              <option value="text">Text only</option>
            </NativeSelect>
          </Field>
          {values.media_type !== "text" && (
            <Field
              label={values.media_type === "video" ? "Video file" : "Image file"}
              htmlFor="creative-media"
              required={!(mode === "edit" && creative?.media_url)}
              error={errors.media}
              hint={
                websitePlacement?.recommended_width
                  ? `Recommended size: ${websitePlacement.recommended_width}×${websitePlacement.recommended_height ?? "?"} px (${websitePlacement.aspect_ratio ?? ""}).`
                  : undefined
              }
            >
              <Input
                id="creative-media"
                type="file"
                accept={values.media_type === "video" ? "video/mp4,video/webm,video/quicktime" : "image/jpeg,image/png,image/webp,image/gif"}
                onChange={(e) => {
                  setMedia(e.target.files?.[0] ?? null);
                  setErrors((er) => ({ ...er, media: "" }));
                }}
              />
            </Field>
          )}
          {values.media_type === "video" && (
            <Field label="Thumbnail (optional)" htmlFor="creative-thumbnail" error={errors.thumbnail} hint="Image up to 2 MB.">
              <Input
                id="creative-thumbnail"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={(e) => setThumbnail(e.target.files?.[0] ?? null)}
              />
            </Field>
          )}
          <Field label="Click URL" htmlFor="creative-click-url" error={errors.click_url} hint="Must start with https://. Leave empty for no link.">
            <Input
              id="creative-click-url"
              value={values.click_url}
              onChange={(e) => set("click_url", e.target.value)}
              placeholder="https://"
            />
          </Field>
          <Field label="Call to action" htmlFor="creative-cta" error={errors.call_to_action}>
            <Input
              id="creative-cta"
              value={values.call_to_action}
              onChange={(e) => set("call_to_action", e.target.value)}
              maxLength={50}
              placeholder="Learn more"
            />
          </Field>
          <Field label="Alt text" htmlFor="creative-alt" error={errors.alt_text} hint="Describes the image for screen readers.">
            <Input id="creative-alt" value={values.alt_text} onChange={(e) => set("alt_text", e.target.value)} maxLength={255} />
          </Field>
          <Field label="Description" htmlFor="creative-description" error={errors.description} className="md:col-span-2">
            <Textarea
              id="creative-description"
              value={values.description}
              onChange={(e) => set("description", e.target.value)}
              rows={2}
            />
          </Field>
        </div>

        <div className="rounded-md border bg-slate-50 p-3 dark:bg-slate-900">
          <p className="mb-2 text-sm font-medium">Preview</p>
          <CreativePreview
            creative={previewCreative}
            websitePlacement={websitePlacement}
            androidPlacement={androidPlacement}
            sponsorName={sponsorName}
            channels={channels}
          />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={pending}>
            {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {mode === "edit" ? "Save creative" : "Upload"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
