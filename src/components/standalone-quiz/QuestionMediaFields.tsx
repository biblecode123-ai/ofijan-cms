"use client";

import React, { useRef } from "react";
import { Music, Trash2, Upload, Video } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { resolveQuestionImageUrl } from "@/lib/question-editor/image";
import { QUIZ_LIMITS, parseVideoUrl, videoEmbedUrl } from "@/lib/standalone-quiz-api";

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error || new Error("Could not read the file."));
    reader.readAsDataURL(file);
  });
}

/** A YouTube or Vimeo link, with a small preview once it is valid. */
export function VideoField({
  value,
  disabled,
  label,
  onChange,
  onRemove,
}: {
  value: string;
  disabled?: boolean;
  label: string;
  onChange: (value: string) => void;
  onRemove: () => void;
}) {
  const video = value.trim() ? parseVideoUrl(value) : null;
  return (
    <div className="space-y-2 rounded-lg border p-3" data-testid="video-field">
      <div className="flex items-center gap-2">
        <Video className="h-4 w-4 shrink-0 text-rose-600" />
        <Input
          value={value}
          disabled={disabled}
          placeholder="YouTube or Vimeo link, e.g. https://youtu.be/…"
          aria-label={`${label} video link`}
          className="h-8"
          onChange={(e) => onChange(e.target.value)}
        />
        {!disabled && (
          <Button type="button" variant="ghost" size="sm" className="text-red-600" onClick={onRemove}>
            <Trash2 className="mr-1 h-4 w-4" />
            Remove
          </Button>
        )}
      </div>
      {value.trim() && !video && <p className="text-xs text-amber-700">Use a YouTube or Vimeo link that starts with https://.</p>}
      {video && (
        <div className="aspect-video w-full max-w-sm overflow-hidden rounded-md border bg-black">
          <iframe
            src={videoEmbedUrl(video)}
            title={`${label} video`}
            className="h-full w-full"
            allow="encrypted-media; picture-in-picture; fullscreen"
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      )}
    </div>
  );
}

/** Upload an audio clip (listening questions). Kept as a data URL until saved. */
export function AudioField({
  value,
  url,
  disabled,
  label,
  onChange,
}: {
  /** Stored path or new data URL; null when there is none. */
  value: string | null;
  /** Playable URL the API gave for a stored clip. */
  url: string | null;
  disabled?: boolean;
  label: string;
  onChange: (value: string | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const src = value?.startsWith("data:") ? value : url || resolveQuestionImageUrl(value);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (!/^audio\//.test(file.type) && !/\.(mp3|m4a|ogg|wav|webm)$/i.test(file.name)) {
      toast.error("Use an MP3, M4A, OGG, WAV or WebM audio file.");
      return;
    }
    if (file.size > QUIZ_LIMITS.audioBytes) {
      toast.error("Audio can be at most 8 MB.");
      return;
    }
    try {
      onChange(await readAsDataUrl(file));
    } catch {
      toast.error("The audio could not be read.");
    } finally {
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className="space-y-2 rounded-lg border p-3" data-testid="audio-field">
      <div className="flex flex-wrap items-center gap-2">
        <Music className="h-4 w-4 shrink-0 text-indigo-600" />
        <span className="text-sm font-medium">Audio</span>
        <span className="text-xs text-muted-foreground">MP3, M4A, OGG, WAV or WebM, up to 8 MB</span>
        {!disabled && (
          <div className="ml-auto flex gap-1">
            <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}>
              <Upload className="mr-1 h-4 w-4" />
              {value ? "Replace" : "Upload"}
            </Button>
            <Button type="button" variant="ghost" size="sm" className="text-red-600" onClick={() => onChange(null)} aria-label={`Remove ${label} audio`}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        )}
        <input
          ref={input}
          type="file"
          accept="audio/*,.mp3,.m4a,.ogg,.wav,.webm"
          className="hidden"
          aria-label={`${label} audio file`}
          data-testid="audio-input"
          onChange={(e) => pick(e.target.files?.[0])}
        />
      </div>
      {src ? (
        <audio controls preload="none" src={src} className="w-full" aria-label={`${label} audio`} />
      ) : (
        <p className="text-xs text-muted-foreground">No audio yet. Students can play it as many times as they like.</p>
      )}
    </div>
  );
}
