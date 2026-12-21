"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { agreementsApi } from "@/lib/ads-system/api";
import { describeLoadError } from "@/lib/admin-load-error";
import type { Agreement } from "@/lib/ads-system/types";
import { ErrorState, LoadingState, PageHeader } from "@/components/ads/ads-ui";
import { AgreementForm } from "@/components/ads/agreement-form";

export default function EditAgreementPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params?.id);
  const [agreement, setAgreement] = useState<Agreement | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setAgreement(await agreementsApi.get(id));
    } catch (err) {
      setLoadError(describeLoadError(err, "agreement"));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="container max-w-5xl space-y-6 py-8">
      <PageHeader
        title={agreement ? `Edit ${agreement.agreement_number}` : "Edit agreement"}
        backHref={`/admin/ads/agreements/${id}`}
        backLabel="Agreement"
      />
      {loading ? (
        <LoadingState label="Loading agreement…" />
      ) : loadError || !agreement ? (
        <ErrorState message={loadError ?? "Agreement not found."} onRetry={load} />
      ) : (
        <AgreementForm agreement={agreement} />
      )}
    </div>
  );
}
