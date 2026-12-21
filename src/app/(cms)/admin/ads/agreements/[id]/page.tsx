"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Download, FileUp, Loader2, Pencil, Plus, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { agreementsApi } from "@/lib/ads-system/api";
import { describeLoadError } from "@/lib/admin-load-error";
import { formatDate, formatMoney, humanize } from "@/lib/ads-system/format";
import { validateContractFile } from "@/lib/ads-system/schemas";
import { AGREEMENT_SETTABLE_STATUSES, type AgreementDetail, type AgreementStatus } from "@/lib/ads-system/types";
import {
  EmptyState,
  ErrorState,
  KeyValue,
  LoadingState,
  NativeSelect,
  PageHeader,
  StatCard,
  StatusBadge,
  errorMessage,
} from "@/components/ads/ads-ui";
import { PaymentDialog } from "@/components/ads/payment-dialog";
import { ReasonDialog } from "@/components/ads/reason-dialog";

export default function AgreementDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params?.id);
  const [agreement, setAgreement] = useState<AgreementDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [nextStatus, setNextStatus] = useState<AgreementStatus | "">("");
  const [statusDialog, setStatusDialog] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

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

  const run = async (key: string, fn: () => Promise<unknown>, success: string) => {
    setPendingAction(key);
    try {
      await fn();
      toast.success(success);
      await load();
    } catch (err) {
      toast.error(errorMessage(err, "The action failed."));
      throw err;
    } finally {
      setPendingAction(null);
    }
  };

  const onContractChosen = async (file: File | undefined) => {
    if (!file || !agreement) return;
    const problem = validateContractFile(file);
    if (problem) {
      toast.error(problem);
      return;
    }
    await run("contract", () => agreementsApi.uploadContract(agreement.id, file), "Contract uploaded.").catch(() => undefined);
    if (fileRef.current) fileRef.current.value = "";
  };

  const download = async (key: string, fn: () => Promise<void>) => {
    setPendingAction(key);
    try {
      await fn();
    } catch (err) {
      toast.error(errorMessage(err, "Download failed."));
    } finally {
      setPendingAction(null);
    }
  };

  if (loading && !agreement) {
    return (
      <div className="container max-w-7xl py-8">
        <LoadingState label="Loading agreement…" />
      </div>
    );
  }
  if (loadError || !agreement) {
    return (
      <div className="container max-w-7xl space-y-6 py-8">
        <PageHeader title="Agreement" backHref="/admin/ads/agreements" backLabel="Agreements" />
        <ErrorState message={loadError ?? "Agreement not found."} onRetry={load} />
      </div>
    );
  }

  const g = agreement;
  const payments = g.payments ?? [];
  const campaigns = g.campaigns ?? [];
  const canApprove = g.agreement_status === "draft" || g.agreement_status === "pending";
  const busy = pendingAction !== null;

  return (
    <div className="container max-w-7xl space-y-6 py-8">
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2">
            {g.agreement_number}
            <StatusBadge status={g.agreement_status} />
            <StatusBadge status={g.payment_status} />
          </span>
        }
        description={
          <>
            {g.title}
            {g.advertiser && (
              <>
                {" · "}
                <Link href={`/admin/ads/advertisers/${g.advertiser.id}`} className="text-primary hover:underline">
                  {g.advertiser.company_name}
                </Link>
              </>
            )}
          </>
        }
        backHref="/admin/ads/agreements"
        backLabel="Agreements"
        actions={
          <>
            {canApprove && (
              <Button onClick={() => run("approve", () => agreementsApi.approve(g.id), "Agreement approved.").catch(() => undefined)} disabled={busy}>
                {pendingAction === "approve" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
                Approve
              </Button>
            )}
            <Button asChild variant="outline">
              <Link href={`/admin/ads/agreements/${g.id}/edit`}>
                <Pencil className="mr-2 h-4 w-4" />
                Edit
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total amount" value={formatMoney(g.total_amount, g.currency)} />
        <StatCard label="Amount paid" value={formatMoney(g.amount_paid ?? 0, g.currency)} />
        <StatCard label="Balance due" value={formatMoney(g.balance_due ?? 0, g.currency)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <KeyValue label="Period">
                {formatDate(g.start_date)} – {formatDate(g.end_date)}
              </KeyValue>
              <KeyValue label="Channels">{(g.channels ?? []).map(humanize).join(", ") || "—"}</KeyValue>
              <KeyValue label="Exclusive allowed">{g.allow_exclusive ? "Yes" : "No"}</KeyValue>
              <KeyValue label="Placements">{(g.placement_keys ?? []).join(", ") || "—"}</KeyValue>
              <KeyValue label="Approved">{g.approved_at ? formatDate(g.approved_at) : "Not yet"}</KeyValue>
            </dl>
            {[
              ["Description", g.description],
              ["Payment terms", g.payment_terms],
              ["Target audience", g.target_audience],
              ["Deliverables", g.deliverables],
              ["Special conditions", g.special_conditions],
              ["Internal notes", g.internal_notes],
            ]
              .filter(([, v]) => !!v)
              .map(([label, v]) => (
                <div key={label as string}>
                  <p className="text-xs uppercase tracking-wider text-slate-500">{label}</p>
                  <p className="mt-0.5 whitespace-pre-wrap text-sm">{v}</p>
                </div>
              ))}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Status</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <NativeSelect aria-label="New status" value={nextStatus} onChange={(e) => setNextStatus(e.target.value as AgreementStatus | "")}>
                <option value="">Change status to…</option>
                {AGREEMENT_SETTABLE_STATUSES.filter((s) => s !== g.agreement_status).map((s) => (
                  <option key={s} value={s}>
                    {humanize(s)}
                  </option>
                ))}
              </NativeSelect>
              <Button className="w-full" variant="outline" disabled={!nextStatus || busy} onClick={() => setStatusDialog(true)}>
                Update status
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Contract</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-sm text-muted-foreground">
                {g.contract_file_name
                  ? g.contract_file_name
                  : g.has_contract === false
                    ? "No contract uploaded yet."
                    : g.has_contract
                      ? "A contract file is attached."
                      : "Upload the signed contract to keep it with the agreement."}
              </p>
              <input
                ref={fileRef}
                type="file"
                className="hidden"
                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                onChange={(e) => onContractChosen(e.target.files?.[0])}
                aria-label="Contract file"
              />
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" disabled={busy} onClick={() => fileRef.current?.click()}>
                  {pendingAction === "contract" ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <FileUp className="mr-1.5 h-4 w-4" />}
                  Upload contract
                </Button>
                {g.has_contract !== false && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => download("contract-dl", () => agreementsApi.downloadContract(g.id, `${g.agreement_number}-contract`))}
                  >
                    {pendingAction === "contract-dl" ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Download className="mr-1.5 h-4 w-4" />}
                    Download
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">PDF, Word, JPG or PNG up to 10 MB.</p>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Payments</CardTitle>
          <Button size="sm" onClick={() => setPaymentOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            Record payment
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {payments.length === 0 ? (
            <EmptyState title="No payments recorded" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-6">Date</TableHead>
                  <TableHead className="text-right">Paid</TableHead>
                  <TableHead className="text-right">Due</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>Recorded by</TableHead>
                  <TableHead className="pr-6 text-right">Receipt</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="pl-6">{formatDate(p.payment_date)}</TableCell>
                    <TableCell className="text-right">{formatMoney(p.amount_paid, p.currency || g.currency)}</TableCell>
                    <TableCell className="text-right">
                      {p.amount_due !== null && p.amount_due !== undefined && p.amount_due !== "" ? formatMoney(p.amount_due, p.currency || g.currency) : "—"}
                    </TableCell>
                    <TableCell>{p.payment_method || "—"}</TableCell>
                    <TableCell>{p.payment_reference || "—"}</TableCell>
                    <TableCell>{p.recorded_by?.name ?? "—"}</TableCell>
                    <TableCell className="pr-6 text-right">
                      {p.has_receipt ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() => download(`receipt-${p.id}`, () => agreementsApi.downloadReceipt(p.id))}
                        >
                          {pendingAction === `receipt-${p.id}` ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Receipt className="mr-1.5 h-4 w-4" />}
                          Download
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">None</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Linked campaigns</CardTitle>
          <Button asChild size="sm" variant="outline">
            <Link href={`/admin/ads/campaigns/create?advertiser_id=${g.advertiser_id}&agreement_id=${g.id}`}>
              <Plus className="mr-1.5 h-4 w-4" />
              New campaign
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {campaigns.length === 0 ? (
            <EmptyState title="No campaigns use this agreement yet" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-6">Campaign</TableHead>
                  <TableHead>Schedule</TableHead>
                  <TableHead className="pr-6">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {campaigns.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="pl-6">
                      <Link href={`/admin/ads/campaigns/${c.id}`} className="font-medium hover:underline">
                        {c.campaign_name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-sm">
                      {formatDate(c.start_at)} – {formatDate(c.end_at)}
                    </TableCell>
                    <TableCell className="pr-6">
                      <StatusBadge status={c.campaign_status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <PaymentDialog
        open={paymentOpen}
        onOpenChange={setPaymentOpen}
        agreementId={g.id}
        currency={g.currency}
        balanceDue={g.balance_due}
        onSaved={load}
      />

      <ReasonDialog
        open={statusDialog}
        onOpenChange={setStatusDialog}
        title={`Change status to ${humanize(nextStatus || "")}`}
        description="The reason is kept in the audit log."
        required={nextStatus === "cancelled"}
        confirmLabel="Update status"
        destructive={nextStatus === "cancelled"}
        onConfirm={async (reason) => {
          if (!nextStatus) return;
          await run("status", () => agreementsApi.setStatus(g.id, nextStatus, reason || undefined), "Agreement status updated.");
          setNextStatus("");
        }}
      />
    </div>
  );
}
