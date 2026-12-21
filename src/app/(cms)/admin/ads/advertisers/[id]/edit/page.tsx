"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { advertisersApi } from "@/lib/ads-system/api";
import { describeLoadError } from "@/lib/admin-load-error";
import type { Advertiser } from "@/lib/ads-system/types";
import { ErrorState, LoadingState, PageHeader } from "@/components/ads/ads-ui";
import { AdvertiserForm } from "@/components/ads/advertiser-form";

export default function EditAdvertiserPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params?.id);
  const [advertiser, setAdvertiser] = useState<Advertiser | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setAdvertiser(await advertisersApi.get(id));
    } catch (err) {
      setLoadError(describeLoadError(err, "advertiser"));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="container max-w-4xl space-y-6 py-8">
      <PageHeader
        title={advertiser ? `Edit ${advertiser.company_name}` : "Edit advertiser"}
        backHref={`/admin/ads/advertisers/${id}`}
        backLabel="Advertiser profile"
      />
      {loading ? (
        <LoadingState label="Loading advertiser…" />
      ) : loadError || !advertiser ? (
        <ErrorState message={loadError ?? "Advertiser not found."} onRetry={load} />
      ) : (
        <AdvertiserForm advertiser={advertiser} />
      )}
    </div>
  );
}
