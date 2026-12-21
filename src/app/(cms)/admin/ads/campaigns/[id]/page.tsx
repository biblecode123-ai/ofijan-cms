"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { audiencesApi, campaignsApi, placementsApi } from "@/lib/ads-system/api";
import { describeLoadError } from "@/lib/admin-load-error";
import {
  CAMPAIGN_ACTION_LABELS,
  campaignActions,
  formatDateTime,
  formatNumber,
  formatPercent,
  humanize,
  needsPaymentOverride,
} from "@/lib/ads-system/format";
import type { AudienceOptions, Campaign, CampaignAction, Eligibility, Placement } from "@/lib/ads-system/types";
import {
  ErrorState,
  KeyValue,
  LoadingState,
  PageHeader,
  StatCard,
  StatusBadge,
  errorMessage,
} from "@/components/ads/ads-ui";
import { AuditLogTable } from "@/components/ads/audit-log-table";
import { CampaignAnalyticsPanel } from "@/components/ads/campaign-analytics";
import { EligibilityList, ruleLabel } from "@/components/ads/campaign-wizard";
import { CreativesManager } from "@/components/ads/creatives-manager";
import { ReasonDialog } from "@/components/ads/reason-dialog";

type DialogKind = "approve-override" | "reject" | "cancel" | null;

export default function CampaignDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = Number(params?.id);
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [placements, setPlacements] = useState<Placement[]>([]);
  const [audiences, setAudiences] = useState<AudienceOptions>({ audiences: [], departments: [], categories: [] });
  const [eligibility, setEligibility] = useState<Eligibility | null>(null);
  const [eligibilityLoading, setEligibilityLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [tab, setTab] = useState("overview");

  const loadEligibility = useCallback(async () => {
    setEligibilityLoading(true);
    try {
      setEligibility(await campaignsApi.eligibility(id));
    } catch {
      setEligibility(null);
    } finally {
      setEligibilityLoading(false);
    }
  }, [id]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [c, p] = await Promise.all([campaignsApi.get(id), placementsApi.list().catch(() => [] as Placement[])]);
      setCampaign(c);
      setPlacements(p);
    } catch (err) {
      setLoadError(describeLoadError(err, "campaign"));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
    loadEligibility();
  }, [load, loadEligibility]);

  useEffect(() => {
    audiencesApi.get().then(setAudiences).catch(() => undefined);
  }, []);

  const refresh = async () => {
    await load();
    loadEligibility();
  };

  const perform = async (action: CampaignAction, fn: () => Promise<unknown>, success: string) => {
    setPendingAction(action);
    try {
      await fn();
      toast.success(success);
      await refresh();
    } catch (err) {
      toast.error(errorMessage(err, "The action failed."));
      throw err;
    } finally {
      setPendingAction(null);
    }
  };

  const onAction = (action: CampaignAction) => {
    if (!campaign) return;
    const c = campaign;
    switch (action) {
      case "approve":
        if (needsPaymentOverride(c.agreement?.payment_status, !!c.agreement)) {
          setDialog("approve-override");
          return;
        }
        perform("approve", () => campaignsApi.approve(c.id), "Campaign approved.").catch(() => undefined);
        return;
      case "reject":
        setDialog("reject");
        return;
      case "cancel":
        setDialog("cancel");
        return;
      case "submit":
        perform("submit", () => campaignsApi.submit(c.id), "Campaign sent for approval.").catch(() => undefined);
        return;
      case "activate":
        perform("activate", () => campaignsApi.activate(c.id), "Campaign activated.").catch(() => undefined);
        return;
      case "pause":
        perform("pause", () => campaignsApi.pause(c.id), "Campaign paused.").catch(() => undefined);
        return;
      case "resume":
        perform("resume", () => campaignsApi.resume(c.id), "Campaign resumed.").catch(() => undefined);
        return;
      case "complete":
        if (!window.confirm("Mark this campaign as completed? It will stop showing.")) return;
        perform("complete", () => campaignsApi.complete(c.id), "Campaign completed.").catch(() => undefined);
        return;
    }
  };

  const remove = async () => {
    if (!campaign || !window.confirm(`Delete the draft "${campaign.campaign_name}"? This can't be undone.`)) return;
    setPendingAction("delete");
    try {
      await campaignsApi.remove(campaign.id);
      toast.success("Draft campaign deleted.");
      router.push("/admin/ads/campaigns");
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't delete the campaign."));
      setPendingAction(null);
    }
  };

  if (loading && !campaign) {
    return (
      <div className="container max-w-7xl py-8">
        <LoadingState label="Loading campaign…" />
      </div>
    );
  }
  if (loadError || !campaign) {
    return (
      <div className="container max-w-7xl space-y-6 py-8">
        <PageHeader title="Campaign" backHref="/admin/ads/campaigns" backLabel="Campaigns" />
        <ErrorState message={loadError ?? "Campaign not found."} onRetry={load} />
      </div>
    );
  }

  const c = campaign;
  const actions = campaignActions(c.campaign_status);
  const busy = pendingAction !== null;
  const editable = !["completed", "cancelled"].includes(c.campaign_status);

  return (
    <div className="container max-w-7xl space-y-6 py-8">
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2">
            {c.campaign_name}
            <StatusBadge status={c.campaign_status} />
            {c.effective_status && c.effective_status !== c.campaign_status && (
              <span className="text-sm font-normal text-muted-foreground">({humanize(c.effective_status)})</span>
            )}
          </span>
        }
        description={
          c.advertiser ? (
            <Link href={`/admin/ads/advertisers/${c.advertiser.id}`} className="text-primary hover:underline">
              {c.advertiser.company_name}
            </Link>
          ) : undefined
        }
        backHref="/admin/ads/campaigns"
        backLabel="Campaigns"
        actions={
          <>
            {actions.map((a) => (
              <Button
                key={a}
                variant={a === "approve" || a === "activate" || a === "submit" || a === "resume" ? "default" : a === "reject" || a === "cancel" ? "outline" : "secondary"}
                onClick={() => onAction(a)}
                disabled={busy}
              >
                {pendingAction === a && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {CAMPAIGN_ACTION_LABELS[a]}
              </Button>
            ))}
            {editable && (
              <Button asChild variant="outline">
                <Link href={`/admin/ads/campaigns/${c.id}/edit`}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Edit
                </Link>
              </Button>
            )}
            {c.campaign_status === "draft" && (
              <Button variant="ghost" onClick={remove} disabled={busy} aria-label="Delete draft">
                {pendingAction === "delete" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              </Button>
            )}
          </>
        }
      />

      {c.rejection_reason && c.campaign_status === "rejected" && (
        <p className="rounded-md border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">Rejected: {c.rejection_reason}</p>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Served" value={formatNumber(c.stats?.served)} />
        <StatCard label="Impressions" value={formatNumber(c.stats?.impressions)} />
        <StatCard label="Clicks" value={formatNumber(c.stats?.clicks)} />
        <StatCard label="CTR" value={formatPercent(c.stats?.ctr)} />
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="creatives">
            Creatives ({c.approved_creatives_count ?? 0}/{c.creatives_count ?? 0})
          </TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
          <TabsTrigger value="audit">History</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">Campaign</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                {c.campaign_description && <p className="whitespace-pre-wrap text-sm">{c.campaign_description}</p>}
                <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <KeyValue label="Agreement">
                    {c.agreement ? (
                      <Link href={`/admin/ads/agreements/${c.agreement.id}`} className="text-primary hover:underline">
                        {c.agreement.agreement_number}
                      </Link>
                    ) : (
                      "Exception"
                    )}
                  </KeyValue>
                  <KeyValue label="Agreement status">
                    {c.agreement ? (
                      <span className="flex flex-wrap gap-1">
                        <StatusBadge status={c.agreement.agreement_status} />
                        <StatusBadge status={c.agreement.payment_status} />
                      </span>
                    ) : (
                      "—"
                    )}
                  </KeyValue>
                  <KeyValue label="Type">{humanize(c.campaign_type)}</KeyValue>
                  <KeyValue label="Starts">{formatDateTime(c.start_at)}</KeyValue>
                  <KeyValue label="Ends">{formatDateTime(c.end_at)}</KeyValue>
                  <KeyValue label="Priority">{c.priority}</KeyValue>
                  <KeyValue label="Delivery">{c.delivery_mode === "asap" ? "As fast as possible" : "Even"}</KeyValue>
                  <KeyValue label="Per viewer">
                    {[
                      c.frequency_cap_daily ? `${c.frequency_cap_daily}/day` : null,
                      c.frequency_cap_total ? `${c.frequency_cap_total} total` : null,
                      c.cooldown_seconds ? `${c.cooldown_seconds}s cooldown` : null,
                    ]
                      .filter(Boolean)
                      .join(", ") || "Placement defaults"}
                  </KeyValue>
                  <KeyValue label="Targets">
                    {[
                      c.daily_limit ? `${formatNumber(c.daily_limit)}/day limit` : null,
                      c.total_impression_target ? `${formatNumber(c.total_impression_target)} impressions` : null,
                      c.total_click_target ? `${formatNumber(c.total_click_target)} clicks` : null,
                    ]
                      .filter(Boolean)
                      .join(", ") || "None"}
                  </KeyValue>
                  {c.agreement_exception_reason && <KeyValue label="Exception reason">{c.agreement_exception_reason}</KeyValue>}
                  {c.payment_override_reason && <KeyValue label="Payment override">{c.payment_override_reason}</KeyValue>}
                  {c.approved_at && <KeyValue label="Approved">{formatDateTime(c.approved_at)}</KeyValue>}
                </dl>
                <div>
                  <p className="mb-1.5 text-xs uppercase tracking-wider text-slate-500">Placements</p>
                  {c.placements.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No placements.</p>
                  ) : (
                    <ul className="flex flex-wrap gap-1.5">
                      {c.placements.map((p) => (
                        <li key={`${p.placement_key}-${p.channel}`} className="rounded-md border px-2 py-1 text-xs">
                          {p.placement_name || p.placement_key} · {humanize(p.channel)}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <p className="mb-1.5 text-xs uppercase tracking-wider text-slate-500">Targeting</p>
                  {c.targeting.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Everyone eligible (Premium users never see ads).</p>
                  ) : (
                    <ul className="space-y-1 text-sm">
                      {c.targeting.map((r) => (
                        <li key={`${r.rule_type}-${r.value}-${r.mode}`}>
                          <span className={r.mode === "include" ? "text-emerald-700" : "text-red-700"}>
                            {r.mode === "include" ? "Include" : "Exclude"}
                          </span>{" "}
                          {humanize(r.rule_type)}: {ruleLabel(r, audiences)}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">Eligibility</CardTitle>
                <Button size="sm" variant="ghost" onClick={loadEligibility} disabled={eligibilityLoading}>
                  {eligibilityLoading && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                  Check again
                </Button>
              </CardHeader>
              <CardContent>
                <EligibilityList eligibility={eligibility} loading={eligibilityLoading} status={c.campaign_status} />
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="creatives" className="mt-4">
          <CreativesManager campaign={c} placements={placements} onChanged={refresh} />
        </TabsContent>

        <TabsContent value="analytics" className="mt-4">
          {tab === "analytics" && <CampaignAnalyticsPanel campaign={c} />}
        </TabsContent>

        <TabsContent value="audit" className="mt-4">
          <Card>
            <CardContent className="pt-4">{tab === "audit" && <AuditLogTable entityType="campaign" entityId={c.id} />}</CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <ReasonDialog
        open={dialog === "approve-override"}
        onOpenChange={(v) => !v && setDialog(null)}
        title="Approve without full payment"
        description={`The agreement is ${humanize(c.agreement?.payment_status ?? "unpaid").toLowerCase()}. Give the reason for approving anyway; it is kept in the audit log.`}
        label="Payment override reason"
        confirmLabel="Approve campaign"
        onConfirm={(reason) => perform("approve", () => campaignsApi.approve(c.id, reason), "Campaign approved.")}
      />
      <ReasonDialog
        open={dialog === "reject"}
        onOpenChange={(v) => !v && setDialog(null)}
        title="Reject campaign"
        description="The campaign goes back to the team that created it with this reason."
        confirmLabel="Reject campaign"
        destructive
        onConfirm={(reason) => perform("reject", () => campaignsApi.reject(c.id, reason), "Campaign rejected.")}
      />
      <ReasonDialog
        open={dialog === "cancel"}
        onOpenChange={(v) => !v && setDialog(null)}
        title="Cancel campaign"
        description="A cancelled campaign stops showing and can't be restarted."
        required={false}
        confirmLabel="Cancel campaign"
        destructive
        onConfirm={(reason) => perform("cancel", () => campaignsApi.cancel(c.id, reason || undefined), "Campaign cancelled.")}
      />
    </div>
  );
}
