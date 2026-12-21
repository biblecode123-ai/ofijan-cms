"use client";

import React from "react";
import { Globe, Smartphone, Type, Video } from "lucide-react";
import { parseAspectRatio } from "@/lib/ads-system/format";
import type { Creative, Placement } from "@/lib/ads-system/types";

interface PreviewProps {
  creative: Pick<Creative, "title" | "description" | "media_type" | "media_url" | "thumbnail_url" | "alt_text" | "call_to_action">;
  /** Display aspect ratio such as "8:1". Defaults to 8:1. */
  aspectRatio?: string | null;
  sponsorName?: string | null;
}

function Media({ creative }: { creative: PreviewProps["creative"] }) {
  if (creative.media_type === "video" && creative.media_url) {
    return (
      <video
        src={creative.media_url}
        poster={creative.thumbnail_url ?? undefined}
        className="h-full w-full object-cover"
        muted
        playsInline
        controls
      />
    );
  }
  if (creative.media_type !== "text" && creative.media_url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={creative.media_url} alt={creative.alt_text || creative.title} className="h-full w-full object-cover" />;
  }
  return (
    <div className="flex h-full w-full items-center gap-3 bg-gradient-to-r from-slate-100 to-slate-50 px-4 dark:from-slate-800 dark:to-slate-900">
      {creative.media_type === "video" ? <Video className="h-5 w-5 text-slate-400" /> : <Type className="h-5 w-5 text-slate-400" />}
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{creative.title}</p>
        {creative.description && <p className="truncate text-xs text-muted-foreground">{creative.description}</p>}
      </div>
      {creative.call_to_action && (
        <span className="ml-auto whitespace-nowrap rounded bg-primary px-2 py-1 text-xs text-primary-foreground">
          {creative.call_to_action}
        </span>
      )}
    </div>
  );
}

/** One banner frame at the given aspect ratio with a "Sponsored" label. */
export function BannerFrame({ creative, aspectRatio, sponsorName }: PreviewProps) {
  const ratio = parseAspectRatio(aspectRatio) ?? 8;
  return (
    <div className="relative w-full overflow-hidden rounded-md border bg-white dark:bg-slate-950" style={{ aspectRatio: String(ratio) }}>
      <Media creative={creative} />
      <span className="absolute right-1 top-1 rounded bg-black/55 px-1.5 py-0.5 text-[10px] text-white">
        {sponsorName ? `Sponsored by ${sponsorName}` : "Sponsored"}
      </span>
    </div>
  );
}

/**
 * Website and Android previews of a creative. The website frame uses the
 * placement's own ratio; Android uses the Android placement ratio (6.4:1 by
 * default) inside a phone-width frame. `channels` limits the previews to the
 * channels the campaign runs on (both when not given).
 */
export function CreativePreview({
  creative,
  websitePlacement,
  androidPlacement,
  sponsorName,
  channels,
}: {
  creative: PreviewProps["creative"];
  websitePlacement?: Pick<Placement, "aspect_ratio" | "placement_name"> | null;
  androidPlacement?: Pick<Placement, "aspect_ratio" | "placement_name"> | null;
  sponsorName?: string | null;
  channels?: readonly string[] | null;
}) {
  const showWebsite = !channels?.length || channels.includes("website");
  const showAndroid = !channels?.length || channels.includes("android");
  return (
    <div className={showWebsite && showAndroid ? "grid gap-4 md:grid-cols-[2fr_1fr]" : "grid gap-4"}>
      {showWebsite && (
      <div>
        <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-500">
          <Globe className="h-3.5 w-3.5" />
          Website{websitePlacement ? ` · ${websitePlacement.placement_name} (${websitePlacement.aspect_ratio ?? "8:1"})` : " · 8:1"}
        </p>
        <BannerFrame creative={creative} aspectRatio={websitePlacement?.aspect_ratio ?? "8:1"} sponsorName={sponsorName} />
      </div>
      )}
      {showAndroid && (
      <div>
        <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-500">
          <Smartphone className="h-3.5 w-3.5" />
          Android{androidPlacement ? ` · ${androidPlacement.placement_name} (${androidPlacement.aspect_ratio ?? "6.4:1"})` : " · 6.4:1"}
        </p>
        <div className="mx-auto max-w-[260px] rounded-2xl border-4 border-slate-800 bg-slate-100 p-2 dark:bg-slate-900">
          <div className="mb-2 h-16 rounded bg-slate-200 dark:bg-slate-800" />
          <BannerFrame creative={creative} aspectRatio={androidPlacement?.aspect_ratio ?? "6.4:1"} sponsorName={sponsorName} />
          <div className="mt-2 h-10 rounded bg-slate-200 dark:bg-slate-800" />
        </div>
      </div>
      )}
    </div>
  );
}
