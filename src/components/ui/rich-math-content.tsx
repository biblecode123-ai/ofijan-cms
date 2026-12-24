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
  const html = useMemo(() => DOMPurify.sanitize(renderMathInHtml(String(children ?? "")), {
    USE_PROFILES: { html: true },
    ADD_TAGS: ["figure", "figcaption"],
    ADD_ATTR: ["colspan", "rowspan", "target", "rel", "width", "height"],
  }), [children]);

  return <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
