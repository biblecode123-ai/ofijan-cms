"use client";

import React from "react";
import { PageHeader } from "@/components/ads/ads-ui";
import { AdvertiserForm } from "@/components/ads/advertiser-form";

export default function CreateAdvertiserPage() {
  return (
    <div className="container max-w-4xl space-y-6 py-8">
      <PageHeader title="New advertiser" backHref="/admin/ads/advertisers" backLabel="Advertisers" />
      <AdvertiserForm />
    </div>
  );
}
