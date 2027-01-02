"use client";

import React, { useMemo } from "react";
import DOMPurify from "dompurify";
import { renderMathInHtml } from "@/components/ui/math-text";

export function RichMathContent({
  children,
  className,
}: {
  children: string | null | undefined;
  className?: string;
}) {
  const html = useMemo(() => {
    const backendOrigin = (process.env.NEXT_PUBLIC_API_URL || "https://2019api.ofijan.com/api").replace(/\/api(?:\/v1)?\/?$/, "");
    const converted = renderMathInHtml(String(children ?? "")).replace(
      /(<img\b[^>]*\bsrc=["'])([^"']+)(["'])/gi,
      (_match, prefix: string, src: string, suffix: string) => {
        if (/^(?:https?:|data:|blob:|\/\/)/i.test(src)) return `${prefix}${src}${suffix}`;
        const path = src.startsWith("/") ? src : src.startsWith("storage/") ? `/${src}` : `/storage/${src}`;
        return `${prefix}${backendOrigin}${path}${suffix}`;
      },
    );
    return DOMPurify.sanitize(converted, {
    USE_PROFILES: { html: true },
    ADD_TAGS: ["figure", "figcaption"],
    ADD_ATTR: ["colspan", "rowspan", "target", "rel", "width", "height"],
    });
  }, [children]);

  return <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
