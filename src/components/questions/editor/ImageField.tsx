"use client";

import React, { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { ImagePlus, Loader2, Trash2, RefreshCw } from "lucide-react";
import { compressImage, MAX_IMAGE_BYTES, resolveQuestionImageUrl } from "@/lib/question-editor/image";

/** One optional image for the question: pick, paste or drop, replace and remove. */
export function ImageField({ value, onChange }: { value: string | null; onChange: (value: string | null) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [broken, setBroken] = useState(false);
  const src = resolveQuestionImageUrl(value);

  const accept = async (file: File | null | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("That file isn't an image.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error("That image is larger than 8 MB. Please use a smaller one.");
      return;
    }
    try {
      setBusy(true);
      setBroken(false);
      onChange(await compressImage(file));
    } catch {
      toast.error("That image couldn't be read.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        accept(e.dataTransfer.files?.[0]);
      }}
      onPaste={(e) => {
        const file = Array.from(e.clipboardData.files || [])[0];
        if (file) {
          e.preventDefault();
          accept(file);
        }
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        aria-label="Choose question image"
        onChange={(e) => {
          accept(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {src ? (
        <div className="flex items-start gap-3">
          {broken ? (
            <div className="flex h-28 w-40 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 p-2 text-center text-xs text-slate-500">
              The saved image couldn't be shown here, but it is still attached.
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt="Question" onError={() => setBroken(true)} className="max-h-40 max-w-[16rem] rounded-lg border border-slate-200 object-contain" />
          )}
          <div className="flex flex-col gap-1">
            <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()} disabled={busy}>
              {busy ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="mr-1 h-3.5 w-3.5" />}
              Replace
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)} className="text-red-600 hover:bg-red-50 hover:text-red-700">
              <Trash2 className="mr-1 h-3.5 w-3.5" /> Remove
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className={`flex w-full items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-4 text-sm transition-colors ${
            dragging ? "border-[#594fb6] bg-[#594fb6]/5 text-[#594fb6]" : "border-slate-300 text-slate-500 hover:border-slate-400 hover:bg-slate-50"
          }`}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
          Add an image (click, drop or paste)
        </button>
      )}
    </div>
  );
}
