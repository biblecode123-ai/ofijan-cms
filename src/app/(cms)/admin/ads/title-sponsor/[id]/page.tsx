"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Loader2, Power, Rocket, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AuditLogTable } from "@/components/ads/audit-log-table";
import { ErrorState, KeyValue, LoadingState, PageHeader, StatusBadge, errorMessage } from "@/components/ads/ads-ui";
import { ReasonDialog } from "@/components/ads/reason-dialog";
import { TitleSponsorAnalytics } from "@/components/ads/title-sponsor-analytics";
import { TitleSponsorForm } from "@/components/ads/title-sponsor-form";
import { PreviewFrame, TitleSponsorPlacements } from "@/components/ads/title-sponsor-placements";
import { TitleSponsorPreviewCard } from "@/components/ads/title-sponsor-preview";
import { describeLoadError } from "@/lib/admin-load-error";
import { formatDate, formatDateTime } from "@/lib/ads-system/format";
import {
  DEFAULT_LOGO_LIMITS,
  STATUS_HELP,
  previewViewFor,
  problemList,
  titleSponsorsApi,
  type TitleSponsorPublic,
  type TitleSponsorSettings,
  type TitleSponsorshipDetail,
} from "@/lib/ads-system/title-sponsor";

type Busy = null | "publish" | "discard" | "deactivate" | "delete";

export default function TitleSponsorDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = Number(params?.id);
  const [s, setS] = useState<TitleSponsorshipDetail | null>(null);
  const [settings, setSettings] = useState<TitleSponsorSettings | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<Busy>(null);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [tab, setTab] = useState("details");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setS(await titleSponsorsApi.get(id));
    } catch (err) {
      setLoadError(describeLoadError(err, "title sponsor"));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (Number.isFinite(id) && id > 0) void load();
  }, [id, load]);

  useEffect(() => {
    titleSponsorsApi.settings().then(setSettings).catch(() => setSettings(null));
  }, []);

  const problems = useMemo(() => problemList(s?.publish_problems), [s?.publish_problems]);
  const canPublish = !!s && (s.publication_status !== "published" || s.has_unpublished_changes);
  const blocked = problems.length > 0 || (s?.conflicts.length ?? 0) > 0;

  const run = async (kind: Exclude<Busy, null>, action: () => Promise<TitleSponsorshipDetail | unknown>, done: string) => {
    setBusy(kind);
    try {
      const result = await action();
      toast.success(done);
      if (kind === "delete") {
        router.push("/admin/ads/title-sponsor");
        return;
      }
      setS(result as TitleSponsorshipDetail);
    } catch (err) {
      toast.error(errorMessage(err, "That didn't work."));
      await load();
    } finally {
      setBusy(null);
    }
  };

  if (loading && !s) return <LoadingState label="Loading the title sponsor…" />;
  if (loadError || !s) return <ErrorState message={loadError ?? "Not found."} onRetry={load} />;

  const publishLabel = s.publication_status === "published" ? "Publish changes" : s.publication_status === "inactive" ? "Publish again" : "Publish";
  const today = settings?.today;
  const startsLater = !!today && !!s.start_date && s.start_date > today;

  return (
    <div className="space-y-6">
      <PageHeader
        backHref="/admin/ads/title-sponsor"
        backLabel="Title sponsor"
        title={
          <span className="flex flex-wrap items-center gap-2">
            {s.sponsor_name}
            <StatusBadge status={s.status} />
            {s.has_unpublished_changes && <StatusBadge status="pending" label="Unpublished changes" />}
          </span>
        }
        description={`${formatDate(s.start_date)} – ${formatDate(s.end_date)} · ${s.advertiser?.company_name ?? "No advertiser"}`}
        actions={
          <>
            {s.has_unpublished_changes && s.published_at && (
              <Button variant="outline" disabled={!!busy} onClick={() => run("discard", () => titleSponsorsApi.discardChanges(s.id), "Changes discarded. Back to the published version.")}>
                {busy === "discard" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Undo2 className="mr-2 h-4 w-4" />}
                Discard changes
              </Button>
            )}
            {s.publication_status === "published" && (
              <Button variant="outline" disabled={!!busy} onClick={() => setConfirmDeactivate(true)}>
                <Power className="mr-2 h-4 w-4" />
                Deactivate
              </Button>
            )}
            {s.publication_status === "draft" && !s.published_at && (
              <Button variant="outline" disabled={!!busy} onClick={() => setConfirmDelete(true)}>
                <Trash2 className="mr-2 h-4 w-4" />
                Delete draft
              </Button>
            )}
            {canPublish && (
              <Button disabled={!!busy} onClick={() => setConfirmPublish(true)}>
                {busy === "publish" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Rocket className="mr-2 h-4 w-4" />}
                {publishLabel}
              </Button>
            )}
          </>
        }
      />

      <Card>
        <CardContent className="space-y-3 pt-6">
          <p className="text-sm">{STATUS_HELP[s.status]}</p>
          {s.has_unpublished_changes && s.published_at && (
            <p className="text-sm text-amber-800">
              You have saved changes that the website doesn&apos;t show yet. It shows the version published on {formatDateTime(s.published_at)} until you publish.
            </p>
          )}
          {s.status === "inactive" && s.deactivation_reason && (
            <p className="text-sm text-muted-foreground">Reason for turning it off: {s.deactivation_reason}</p>
          )}
          {canPublish && blocked && (
            <div role="alert" className="flex gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-medium">Before you can publish:</p>
                <ul className="mt-1 list-disc pl-5">
                  {problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                  {s.conflicts.map((c) => (
                    <li key={`c-${c.id}`}>{c.message}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
          {canPublish && !blocked && (
            <p className="flex items-center gap-2 text-sm text-emerald-700">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Ready to publish. Check the preview first.
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            The website picks up a publish or deactivation within about 5 minutes.
          </p>
        </CardContent>
      </Card>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="pages">Pages</TabsTrigger>
          <TabsTrigger value="preview">Preview</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>

        <TabsContent value="details" className="mt-4">
          <TitleSponsorForm sponsorship={s} limits={settings?.logo ?? DEFAULT_LOGO_LIMITS} onSaved={setS} />
        </TabsContent>

        <TabsContent value="pages" className="mt-4">
          <TitleSponsorPlacements sponsorship={s} variants={settings?.variants ?? ["homepage", "landing", "compact"]} onSaved={setS} />
        </TabsContent>

        <TabsContent value="preview" className="mt-4 space-y-4">
          <PreviewSet
            title={s.publication_status === "draft" ? "Preview" : "Working copy"}
            description="How each turned-on page will look after you publish."
            payload={s.preview}
            sponsorship={s}
          />
          {s.published && s.has_unpublished_changes && (
            <PreviewSet
              title="Published version"
              description="What the website shows now."
              payload={s.published}
              sponsorship={s}
            />
          )}
        </TabsContent>

        <TabsContent value="analytics" className="mt-4">
          {s.published_at ? (
            <TitleSponsorAnalytics id={s.id} />
          ) : (
            <p className="text-sm text-muted-foreground">Numbers appear here once the sponsor is published and shown.</p>
          )}
        </TabsContent>

        <TabsContent value="history" className="mt-4 space-y-4">
          <Card>
            <CardContent className="grid gap-4 pt-6 sm:grid-cols-2 lg:grid-cols-4">
              <KeyValue label="Published">{s.publish_count} time{s.publish_count === 1 ? "" : "s"}</KeyValue>
              <KeyValue label="Last published">
                {s.published_at ? `${formatDateTime(s.published_at)}${s.published_by ? ` by ${s.published_by.name}` : ""}` : "Never"}
              </KeyValue>
              <KeyValue label="Turned off">
                {s.deactivated_at ? `${formatDateTime(s.deactivated_at)}${s.deactivated_by ? ` by ${s.deactivated_by.name}` : ""}` : "—"}
              </KeyValue>
              <KeyValue label="Created">{formatDateTime(s.created_at)}</KeyValue>
            </CardContent>
          </Card>
          <AuditLogTable entityType="title_sponsorship" entityId={s.id} />
        </TabsContent>
      </Tabs>

      <Dialog open={confirmPublish} onOpenChange={setConfirmPublish}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{publishLabel}?</DialogTitle>
            <DialogDescription>
              {startsLater
                ? `It will start showing on ${formatDate(s.start_date)} and stop after ${formatDate(s.end_date)}.`
                : `It will show on the website within about 5 minutes, until ${formatDate(s.end_date)}.`}
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Showing on {s.placements.filter((p) => p.is_enabled).map((p) => p.page_name).join(", ") || "no pages"}.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmPublish(false)}>
              Cancel
            </Button>
            <Button
              disabled={!!busy}
              onClick={async () => {
                setConfirmPublish(false);
                await run("publish", () => titleSponsorsApi.publish(s.id), startsLater ? "Published. It starts on its start date." : "Published.");
              }}
            >
              {publishLabel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ReasonDialog
        open={confirmDeactivate}
        onOpenChange={setConfirmDeactivate}
        title="Turn off this title sponsor?"
        description="It leaves the website within about 5 minutes. Its history and numbers are kept, and you can publish it again later."
        label="Reason"
        required={false}
        destructive
        confirmLabel="Deactivate"
        onConfirm={async (reason) => {
          await run("deactivate", () => titleSponsorsApi.deactivate(s.id, reason || undefined), "Turned off.");
        }}
      />

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this draft?</DialogTitle>
            <DialogDescription>It has never been published. This can&apos;t be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={!!busy}
              onClick={async () => {
                setConfirmDelete(false);
                await run("delete", () => titleSponsorsApi.remove(s.id), "Draft deleted.");
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PreviewSet({
  title,
  description,
  payload,
  sponsorship,
}: {
  title: string;
  description: string;
  payload: TitleSponsorPublic | null;
  sponsorship: TitleSponsorshipDetail;
}) {
  const pages = sponsorship.placements
    .map((page) => ({ page, p: payload?.placements?.[page.page_key] }))
    .filter(({ p }) => p?.enabled);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {pages.length === 0 ? (
          <p className="text-sm text-muted-foreground">No pages are turned on.</p>
        ) : (
          pages.map(({ page, p }) => {
            const view = previewViewFor(payload, {
              variant: p!.variant,
              display_message: p!.message,
              show_cta: p!.show_cta,
            });
            return (
              <div key={page.page_key} className="space-y-1.5">
                <p className="text-sm font-medium">
                  {page.page_name} <span className="font-normal text-muted-foreground">· {page.position}</span>
                </p>
                {view ? (
                  <PreviewFrame path={page.path}>
                    <TitleSponsorPreviewCard view={view} />
                  </PreviewFrame>
                ) : (
                  <p className="text-sm text-muted-foreground">Add a sponsor name to see the preview.</p>
                )}
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
