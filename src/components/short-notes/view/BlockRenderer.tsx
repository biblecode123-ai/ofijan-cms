"use client";

import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { SafeHTML } from "@/components/ui/safe-html";
import MathText from "@/components/ui/math-text";
import { Block } from "../editor/types";
import { youtubeId } from "../editor/blocks/youtube";
import { parseShortNoteBlocks } from "../content";

const ChartPreview = dynamic(
  () => import("../editor/blocks/ChartPreview").then((m) => m.ChartPreview),
  { ssr: false, loading: () => <div className="h-64 w-full animate-pulse rounded bg-slate-100" /> }
);

const CALLOUT_STYLES: Record<string, { wrapper: string; label: string }> = {
  info: { wrapper: "border-blue-500 bg-blue-50 text-blue-900", label: "Info" },
  warning: { wrapper: "border-amber-500 bg-amber-50 text-amber-900", label: "Warning" },
  important: { wrapper: "border-rose-500 bg-rose-50 text-rose-900", label: "Important" },
  tip: { wrapper: "border-emerald-500 bg-emerald-50 text-emerald-900", label: "Tip" },
};

const text = (value: unknown) => (typeof value === "string" ? value : "");
const listOfText = (value: unknown) =>
  Array.isArray(value) ? value.map((item) => text(item)) : [];

/**
 * DOMPurify needs a DOM, so the server pass renders the lesson text without
 * markup and the client upgrades to sanitized HTML after mount.
 */
function RichText({ html, className }: { html: string; className?: string }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return (
      <p className={`whitespace-pre-line ${className ?? ""}`}>
        {html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim()}
      </p>
    );
  }

  return <SafeHTML html={html} className={className} />;
}

function BlockView({ block }: { block: Block }) {
  const data = block.data ?? {};

  switch (block.type) {
    case "text":
      return <RichText html={text(data.content)} className="prose prose-sm max-w-none text-slate-700" />;

    case "heading": {
      const level = Math.min(4, Math.max(1, Number(data.level) || 2));
      const Tag = `h${level}` as keyof JSX.IntrinsicElements;
      const headingClass =
        level === 1 ? "text-2xl font-bold" : level === 2 ? "text-xl font-bold" : level === 3 ? "text-lg font-semibold" : "text-base font-semibold";
      return (
        <MathText as={Tag as "h2"} className={`${headingClass} text-slate-900`}>
          {text(data.content)}
        </MathText>
      );
    }

    case "list": {
      const items = listOfText(data.items);
      if (items.length === 0) return null;
      const ordered = data.style === "numbered";
      const ListTag = ordered ? "ol" : "ul";
      return (
        <ListTag className={`${ordered ? "list-decimal" : "list-disc"} space-y-1 pl-6 text-slate-700`}>
          {items.map((item, index) => (
            <li key={index}>
              <MathText>{item}</MathText>
            </li>
          ))}
        </ListTag>
      );
    }

    case "quote": {
      const attribution = text(data.attribution);
      return (
        <blockquote className="border-l-4 border-slate-300 pl-4 italic text-slate-700">
          <MathText as="p">{text(data.content)}</MathText>
          {attribution ? (
            <footer className="mt-1 text-sm not-italic text-slate-500">— {attribution}</footer>
          ) : null}
        </blockquote>
      );
    }

    case "callout": {
      const style = CALLOUT_STYLES[text(data.type)] ?? CALLOUT_STYLES.info;
      return (
        <div className={`rounded-r border-l-4 p-3 text-sm ${style.wrapper}`}>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide">{style.label}</p>
          <MathText as="p">{text(data.content)}</MathText>
        </div>
      );
    }

    case "image": {
      const url = text(data.url);
      if (!url) return null;
      return (
        <figure className="space-y-1">
          {/* Remote user-supplied URL; next/image needs every host allow-listed. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={text(data.caption) || "Lesson image"} className="mx-auto max-h-96 rounded border object-contain" />
          {text(data.caption) ? (
            <figcaption className="text-center text-xs text-slate-500">{text(data.caption)}</figcaption>
          ) : null}
        </figure>
      );
    }

    case "video": {
      const url = text(data.url);
      const id = youtubeId(url);
      const isFile = /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(url);
      if (!id && !isFile) return null;
      return (
        <figure className="space-y-1">
          {id ? (
            <div className="aspect-video w-full overflow-hidden rounded border bg-slate-950">
              <iframe
                src={`https://www.youtube.com/embed/${id}`}
                title={text(data.caption) || "Lesson video"}
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : (
            <video src={url} controls className="w-full rounded border bg-slate-950" />
          )}
          {text(data.caption) ? (
            <figcaption className="text-center text-xs text-slate-500">{text(data.caption)}</figcaption>
          ) : null}
        </figure>
      );
    }

    case "table": {
      const headers = listOfText(data.headers);
      const rows: string[][] = Array.isArray(data.rows)
        ? data.rows.map((row: unknown) => listOfText(row))
        : [];
      if (headers.length === 0) return null;
      return (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50">
                {headers.map((header, index) => (
                  <th key={index} className="border p-2 text-left font-semibold text-slate-800">
                    <MathText>{header}</MathText>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => (
                <tr key={rowIndex} className="even:bg-slate-50/50">
                  {headers.map((_, columnIndex) => (
                    <td key={columnIndex} className="border p-2 align-top text-slate-700">
                      <MathText>{row[columnIndex] ?? ""}</MathText>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }

    case "code": {
      const code = text(data.code);
      if (!code.trim()) return null;
      return (
        <div className="overflow-hidden rounded-md">
          <div className="flex items-center justify-between bg-slate-800 px-3 py-1 text-xs text-slate-300">
            <span>{text(data.language) || "text"}</span>
          </div>
          <pre className="overflow-x-auto bg-slate-950 p-4 text-sm text-slate-100">
            <code>{code}</code>
          </pre>
        </div>
      );
    }

    case "equation": {
      const latex = text(data.latex);
      if (!latex.trim()) return null;
      return (
        <div className="overflow-x-auto py-2">
          <MathText as="div" className="text-center text-lg text-slate-900">
            {`$$${latex}$$`}
          </MathText>
        </div>
      );
    }

    case "chart": {
      const chartType = ["bar", "line", "area", "pie"].includes(text(data.chart_type))
        ? (text(data.chart_type) as "bar" | "line" | "area" | "pie")
        : "bar";
      const points = Array.isArray(data.data)
        ? data.data.map((point: any) => ({
            name: text(point?.name),
            value: Number.isFinite(Number(point?.value)) ? Number(point.value) : 0,
          }))
        : [];
      if (points.length === 0) return null;
      return (
        <div className="rounded border bg-white p-2">
          <ChartPreview chartType={chartType} data={points} />
        </div>
      );
    }

    case "diagram": {
      const nodes = listOfText(data.nodes).filter((node) => node.trim());
      if (nodes.length === 0) return null;
      return (
        <div className="space-y-2">
          {nodes.map((node, index) => (
            <React.Fragment key={index}>
              <div className="rounded border border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-800">
                <MathText>{node}</MathText>
              </div>
              {index < nodes.length - 1 ? (
                <div className="text-center text-slate-400" aria-hidden="true">
                  ↓
                </div>
              ) : null}
            </React.Fragment>
          ))}
        </div>
      );
    }

    default:
      return null;
  }
}

export function BlockRenderer({ blocks }: { blocks: Block[] }) {
  return (
    <div className="space-y-5">
      {blocks.map((block) => (
        <BlockView key={block.id} block={block} />
      ))}
    </div>
  );
}

/**
 * Renders a stored short-note `content` string: structured blocks when present,
 * otherwise the legacy HTML editor output.
 */
export function ShortNoteContent({ content }: { content?: string | null }) {
  const blocks = useMemo(() => parseShortNoteBlocks(content), [content]);

  if (blocks) return <BlockRenderer blocks={blocks} />;
  if (content?.trim()) {
    return <RichText html={content} className="prose prose-sm max-w-none dark:prose-invert" />;
  }
  return null;
}
