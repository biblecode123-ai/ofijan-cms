"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { campaignsApi } from "@/lib/ads-system/api";
import { describeLoadError } from "@/lib/admin-load-error";
import { formatDate, formatDateTime, humanize } from "@/lib/ads-system/format";
import type { Campaign, DateRange } from "@/lib/ads-system/types";
import { ErrorState, KeyValue, LoadingState, PageHeader } from "@/components/ads/ads-ui";
import { CampaignAnalyticsPanel } from "@/components/ads/campaign-analytics";

/**
 * Print stylesheet: only the report prints. The CMS sidebar and top bar are
 * hidden, cards keep their borders, and charts avoid page breaks.
 */
const PRINT_CSS = `
@media print {
  @page { size: A4; margin: 14mm; }
  body { background: #fff !important; }
  aside, header, nav, [data-sonner-toaster] { display: none !important; }
  main { padding: 0 !important; overflow: visible !important; }
  .lg\\:pl-64 { padding-left: 0 !important; }
  .ads-report { max-width: none !important; padding: 0 !important; }
  .ads-report .break-inside-avoid { break-inside: avoid; page-break-inside: avoid; }
  .ads-report * { box-shadow: none !important; }
}
`;

function Report() {
  const params = useParams<{ id: string }>();
  const query = useSearchParams();
  const id = Number(params?.id);
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const from = query?.get("from");
  const to = query?.get("to");
  const initialRange: DateRange | undefined = from && to ? { from, to } : undefined;

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setCampaign(await campaignsApi.get(id));
    } catch (err) {
      setLoadError(describeLoadError(err, "campaign"));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingState label="Loading report…" />;
  if (loadError || !campaign) return <ErrorState message={loadError ?? "Campaign not found."} onRetry={load} />;

  const c = campaign;
  return (
    <div className="space-y-6">
      <PageHeader
        title={`Campaign report: ${c.campaign_name}`}
        description={`Prepared ${formatDate(new Date().toISOString())} by Ofijan`}
        backHref={`/admin/ads/campaigns/${c.id}`}
        backLabel="Campaign"
        actions={
          <Button onClick={() => window.print()}>
            <Printer className="mr-2 h-4 w-4" />
            Print or save as PDF
          </Button>
        }
      />
      <dl className="grid gap-4 rounded-md border p-4 sm:grid-cols-2 lg:grid-cols-4">
        <KeyValue label="Advertiser">{c.advertiser?.company_name ?? "—"}</KeyValue>
        <KeyValue label="Agreement">{c.agreement?.agreement_number ?? "—"}</KeyValue>
        <KeyValue label="Status">{humanize(c.campaign_status)}</KeyValue>
        <KeyValue label="Schedule">
          {formatDateTime(c.start_at)} – {formatDateTime(c.end_at)}
        </KeyValue>
        <KeyValue label="Placements">
          {c.placements.map((p) => `${p.placement_name || p.placement_key} (${humanize(p.channel)})`).join(", ") || "—"}
        </KeyValue>
      </dl>
      <CampaignAnalyticsPanel campaign={c} printable initialRange={initialRange} />
    </div>
  );
}

export default function CampaignReportPage() {
  return (
    <div className="ads-report container max-w-6xl py-8">
      <style dangerouslySetInnerHTML={{ __html: PRINT_CSS }} />
      <Suspense fallback={<LoadingState />}>
        <Report />
      </Suspense>
    </div>
  );
}
