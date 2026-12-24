"use client";

import React, { useRef } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { resolveQuestionImageUrl } from "@/lib/question-editor/image";

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error || new Error("Could not read image."));
    reader.readAsDataURL(file);
  });
}

/** Multiple supporting images for one standard exam question. */
export function ImageGalleryField({
  value,
  onChange,
  disabled,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const next: string[] = [];
    for (const file of Array.from(files)) {
      if (!["image/png", "image/jpeg", "image/gif", "image/webp"].includes(file.type)) {
        toast.error(`${file.name}: use PNG, JPG, GIF or WebP.`);
        continue;
      }
      if (file.size > 5 * 1024 * 1024) {
        toast.error(`${file.name}: image must be 5 MB or smaller.`);
        continue;
      }
      try {
        next.push(await readAsDataUrl(file));
      } catch {
        toast.error(`${file.name}: could not read image.`);
      }
    }
    if (next.length) onChange([...value, ...next]);
    if (input.current) input.current.value = "";
  };

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 p-3" data-testid="question-image-gallery">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-slate-800">Additional images</p>
          <p className="text-xs text-slate-500">Add diagrams, maps, graphs or other supporting images. PNG, JPG, GIF or WebP, up to 5 MB each.</p>
        </div>
        {!disabled && (
          <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}>
            <ImagePlus className="mr-2 h-4 w-4" /> Add images
          </Button>
        )}
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/gif,image/webp"
          multiple
          className="hidden"
          aria-label="Add supporting question images"
          onChange={(event) => addFiles(event.target.files)}
        />
      </div>
      {value.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {value.map((image, index) => (
            <div key={`${index}-${image.slice(0, 24)}`} className="relative rounded-md border bg-slate-50 p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={resolveQuestionImageUrl(image) || image} alt={`Supporting image ${index + 1}`} className="h-28 w-full object-contain" />
              {!disabled && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-1 top-1 h-7 w-7 bg-white/90 text-red-600"
                  aria-label={`Remove supporting image ${index + 1}`}
                  onClick={() => onChange(value.filter((_, itemIndex) => itemIndex !== index))}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
