"use client";

import React, { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Eye, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  VARIANT_LABELS,
  placementsChanged,
  previewViewFor,
  titleSponsorsApi,
  toPlacementInputs,
  type TitleSponsorPlacementInput,
  type TitleSponsorVariant,
  type TitleSponsorshipDetail,
} from "@/lib/ads-system/title-sponsor";
import { NativeSelect, errorMessage } from "./ads-ui";
import { TitleSponsorPreviewCard } from "./title-sponsor-preview";

/** A light page-like frame so the preview reads as it will on the site. */
export function PreviewFrame({ path, children }: { path: string; children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-lg border bg-slate-50">
      <div className="flex items-center gap-2 border-b bg-white px-3 py-1.5 text-xs text-slate-500">
        <span className="flex gap-1" aria-hidden="true">
          <span className="h-2 w-2 rounded-full bg-slate-300" />
          <span className="h-2 w-2 rounded-full bg-slate-300" />
          <span className="h-2 w-2 rounded-full bg-slate-300" />
        </span>
        <span className="truncate">ofijan.com{path}</span>
      </div>
      <div className="p-4 sm:p-6">{children}</div>
    </div>
  );
}

/**
 * Where the sponsor shows: one row per website page with on/off, the style,
 * an optional message and whether the button shows. Saving changes only the
 * working copy; Publish sends it to the website.
 */
export function TitleSponsorPlacements({
  sponsorship,
  variants,
  onSaved,
}: {
  sponsorship: TitleSponsorshipDetail;
  variants: TitleSponsorVariant[];
  onSaved: (saved: TitleSponsorshipDetail) => void;
}) {
  const initial = useMemo(() => toPlacementInputs(sponsorship.placements), [sponsorship.placements]);
  const [rows, setRows] = useState<TitleSponsorPlacementInput[]>(initial);
  const [saving, setSaving] = useState(false);
  const [previewKey, setPreviewKey] = useState<string | null>(null);

  useEffect(() => setRows(initial), [initial]);

  const dirty = placementsChanged(rows, initial);
  const hasCta = !!sponsorship.preview?.cta;

  const update = (key: string, patch: Partial<TitleSponsorPlacementInput>) =>
    setRows((current) => current.map((r) => (r.page_key === key ? { ...r, ...patch } : r)));

  const save = async () => {
    setSaving(true);
    try {
      const saved = await titleSponsorsApi.savePlacements(
        sponsorship.id,
        rows.map((r) => ({ ...r, display_message: r.display_message?.trim() ? r.display_message.trim() : null })),
      );
      toast.success(
        sponsorship.publication_status === "draft"
          ? "Page settings saved."
          : "Page settings saved. Publish to show them on the website.",
      );
      onSaved(saved);
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't save the page settings."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div>
          <CardTitle className="text-base">Pages</CardTitle>
          <CardDescription>
            Choose where the sponsor shows. It never shows on exam, question, answer, sign-in, payment or account screens.
          </CardDescription>
        </div>
        <Button onClick={save} disabled={!dirty || saving}>
          {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Save pages
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {!hasCta && (
          <p className="text-xs text-muted-foreground">
            Add a button link in Details to let a page show the sponsor&apos;s button.
          </p>
        )}
        {sponsorship.placements.map((page) => {
          const row = rows.find((r) => r.page_key === page.page_key);
          if (!row) return null;
          const view = previewViewFor(sponsorship.preview, row);
          const open = previewKey === page.page_key;
          return (
            <div key={page.page_key} className="rounded-lg border p-3">
              <div className="flex flex-wrap items-center gap-3">
                <Switch
                  id={`enabled-${page.page_key}`}
                  checked={row.is_enabled}
                  onCheckedChange={(v) => update(page.page_key, { is_enabled: v })}
                  aria-label={`Show on ${page.page_name}`}
                />
                <div className="min-w-0 flex-1">
                  <label htmlFor={`enabled-${page.page_key}`} className="font-medium">
                    {page.page_name}
                  </label>
                  <p className="text-xs text-muted-foreground">
                    {page.path} · {page.position}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPreviewKey(open ? null : page.page_key)}
                  aria-expanded={open}
                >
                  <Eye className="mr-1.5 h-4 w-4" />
                  {open ? "Hide preview" : "Preview"}
                </Button>
              </div>
              <div className="mt-3 grid gap-3 md:grid-cols-[180px_1fr_auto] md:items-center">
                <div>
                  <label className="sr-only" htmlFor={`variant-${page.page_key}`}>
                    Style for {page.page_name}
                  </label>
                  <NativeSelect
                    id={`variant-${page.page_key}`}
                    value={row.variant}
                    onChange={(e) => update(page.page_key, { variant: e.target.value as TitleSponsorVariant })}
                  >
                    {variants.map((v) => (
                      <option key={v} value={v}>
                        {VARIANT_LABELS[v] ?? v}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <div>
                  <label className="sr-only" htmlFor={`message-${page.page_key}`}>
                    Message for {page.page_name}
                  </label>
                  <Input
                    id={`message-${page.page_key}`}
                    maxLength={300}
                    value={row.display_message ?? ""}
                    placeholder={sponsorship.partnership_statement ? `Default: ${sponsorship.partnership_statement}` : "Message (optional)"}
                    onChange={(e) => update(page.page_key, { display_message: e.target.value })}
                  />
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <Switch
                    checked={row.show_cta}
                    onCheckedChange={(v) => update(page.page_key, { show_cta: v })}
                    aria-label={`Show the button on ${page.page_name}`}
                  />
                  Button
                </label>
              </div>
              {open && (
                <div className="mt-3">
                  {view ? (
                    <PreviewFrame path={page.path}>
                      <TitleSponsorPreviewCard view={view} />
                    </PreviewFrame>
                  ) : (
                    <p className="text-sm text-muted-foreground">Add a sponsor name to see the preview.</p>
                  )}
                  {!row.is_enabled && (
                    <p className="mt-2 text-xs text-muted-foreground">This page is turned off, so nothing will show there.</p>
                  )}
                  {row.variant === "compact" && (
                    <p className="mt-2 text-xs text-muted-foreground">The compact style shows no message, only the name and button.</p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
