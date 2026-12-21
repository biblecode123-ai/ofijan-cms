"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { LoadingState, PageHeader } from "@/components/ads/ads-ui";
import { CampaignWizard } from "@/components/ads/campaign-wizard";

function CreateCampaign() {
  const params = useSearchParams();
  return (
    <CampaignWizard
      defaultAdvertiserId={params?.get("advertiser_id") ?? ""}
      defaultAgreementId={params?.get("agreement_id") ?? ""}
    />
  );
}

export default function CreateCampaignPage() {
  return (
    <div className="container max-w-7xl space-y-6 py-8">
      <PageHeader
        title="New campaign"
        description="The campaign is saved as a draft before you add creatives. Nothing runs until it is approved and activated."
        backHref="/admin/ads/campaigns"
        backLabel="Campaigns"
      />
      <Suspense fallback={<LoadingState />}>
        <CreateCampaign />
      </Suspense>
    </div>
  );
}
