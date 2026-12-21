"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { campaignsApi } from "@/lib/ads-system/api";
import { describeLoadError } from "@/lib/admin-load-error";
import type { Campaign } from "@/lib/ads-system/types";
import { ErrorState, LoadingState, PageHeader } from "@/components/ads/ads-ui";
import { CampaignWizard } from "@/components/ads/campaign-wizard";

export default function EditCampaignPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params?.id);
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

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

  return (
    <div className="container max-w-7xl space-y-6 py-8">
      <PageHeader
        title={campaign ? `Edit ${campaign.campaign_name}` : "Edit campaign"}
        backHref={`/admin/ads/campaigns/${id}`}
        backLabel="Campaign"
      />
      {loading ? (
        <LoadingState label="Loading campaign…" />
      ) : loadError || !campaign ? (
        <ErrorState message={loadError ?? "Campaign not found."} onRetry={load} />
      ) : (
        <CampaignWizard campaign={campaign} />
      )}
    </div>
  );
}
