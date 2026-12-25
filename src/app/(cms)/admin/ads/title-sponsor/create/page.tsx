"use client";

import React, { useEffect, useState } from "react";
import { PageHeader } from "@/components/ads/ads-ui";
import { TitleSponsorForm } from "@/components/ads/title-sponsor-form";
import { DEFAULT_LOGO_LIMITS, titleSponsorsApi, type LogoLimits } from "@/lib/ads-system/title-sponsor";

export default function CreateTitleSponsorPage() {
  const [limits, setLimits] = useState<LogoLimits>(DEFAULT_LOGO_LIMITS);
  useEffect(() => {
    titleSponsorsApi
      .settings()
      .then((s) => s?.logo && setLimits(s.logo))
      .catch(() => undefined);
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="New title sponsor"
        description="Saved as a draft. Nothing shows on the website until you publish it."
        backHref="/admin/ads/title-sponsor"
        backLabel="Title sponsor"
      />
      <TitleSponsorForm limits={limits} />
    </div>
  );
}
