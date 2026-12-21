"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { LoadingState, PageHeader } from "@/components/ads/ads-ui";
import { AgreementForm } from "@/components/ads/agreement-form";

function CreateAgreement() {
  const params = useSearchParams();
  return <AgreementForm defaultAdvertiserId={params?.get("advertiser_id") ?? ""} />;
}

export default function CreateAgreementPage() {
  return (
    <div className="container max-w-5xl space-y-6 py-8">
      <PageHeader title="New agreement" backHref="/admin/ads/agreements" backLabel="Agreements" />
      <Suspense fallback={<LoadingState />}>
        <CreateAgreement />
      </Suspense>
    </div>
  );
}
