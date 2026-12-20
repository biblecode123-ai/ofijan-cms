"use client";

import React, { useRef, useState } from "react";
import { toast } from "sonner";
import { ImagePlus, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { compressImage, MAX_IMAGE_BYTES, resolveQuestionImageUrl } from "@/lib/question-editor/image";

/** A small picker for an answer's image, with a thumbnail once chosen. */
export function OptionImageButton({
  value,
  onChange,
  disabled,
  label,
}: {
  value: string | null;
  onChange: (value: string | null) => void;
  disabled?: boolean;
  label: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const src = resolveQuestionImageUrl(value);

  const accept = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/") || /svg/i.test(file.type)) {
      toast.error("Use a PNG, JPG, GIF or WebP image.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error("That image is larger than 8 MB. Please use a smaller one.");
      return;
    }
    try {
      setBusy(true);
      onChange(await compressImage(file, 600));
    } catch {
      toast.error("That image couldn't be read.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex shrink-0 items-center">
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        className="hidden"
        aria-label={`Choose image for ${label}`}
        onChange={(e) => {
          accept(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {src ? (
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={`${label} image`} className="h-10 w-14 rounded border object-cover" />
          {!disabled && (
            <button
              type="button"
              aria-label={`Remove image from ${label}`}
              onClick={() => onChange(null)}
              className="absolute -right-1.5 -top-1.5 rounded-full bg-white p-0.5 text-red-600 shadow ring-1 ring-slate-200"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      ) : (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled={disabled || busy}
          aria-label={`Add image to ${label}`}
          title="Add an image to this answer"
          onClick={() => inputRef.current?.click()}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
        </Button>
      )}
    </div>
  );
}

export default OptionImageButton;
