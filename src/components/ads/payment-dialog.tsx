"use client";

import React, { useEffect, useState } from "react";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { agreementsApi } from "@/lib/ads-system/api";
import { RECEIPT_MAX_BYTES, paymentSchema, paymentToInput, type PaymentFormValues } from "@/lib/ads-system/schemas";
import { Field, errorMessage } from "./ads-ui";

export function PaymentDialog({
  open,
  onOpenChange,
  agreementId,
  currency,
  balanceDue,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  agreementId: number;
  currency: string;
  balanceDue?: number | string | null;
  onSaved: () => void;
}) {
  const blank = (): PaymentFormValues => ({
    amount_due: balanceDue !== undefined && balanceDue !== null && Number(balanceDue) > 0 ? String(balanceDue) : "",
    amount_paid: "",
    currency: currency || "ETB",
    payment_date: format(new Date(), "yyyy-MM-dd"),
    payment_reference: "",
    payment_method: "",
    internal_notes: "",
  });
  const [values, setValues] = useState<PaymentFormValues>(blank);
  const [receipt, setReceipt] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (open) {
      setValues(blank());
      setReceipt(null);
      setErrors({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const set = (key: keyof PaymentFormValues, value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => ({ ...e, [key]: "" }));
  };

  const submit = async () => {
    const parsed = paymentSchema.safeParse(values);
    const next: Record<string, string> = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const k = String(issue.path[0]);
        if (!next[k]) next[k] = issue.message;
      }
    }
    if (receipt && receipt.size > RECEIPT_MAX_BYTES) next.receipt = "Receipt must be 10 MB or smaller.";
    if (Object.keys(next).length) {
      setErrors(next);
      return;
    }
    setPending(true);
    try {
      await agreementsApi.recordPayment(agreementId, paymentToInput(values, receipt));
      toast.success("Payment recorded.");
      onSaved();
      onOpenChange(false);
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't record the payment."));
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !pending && onOpenChange(v)}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Record payment</DialogTitle>
          <DialogDescription>The agreement's payment status updates from the recorded payments.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Amount paid" htmlFor="pay-amount" required error={errors.amount_paid}>
            <Input id="pay-amount" inputMode="decimal" value={values.amount_paid} onChange={(e) => set("amount_paid", e.target.value)} />
          </Field>
          <Field label="Currency" htmlFor="pay-currency" required error={errors.currency}>
            <Input id="pay-currency" maxLength={3} className="uppercase" value={values.currency} onChange={(e) => set("currency", e.target.value)} />
          </Field>
          <Field label="Amount due" htmlFor="pay-due" error={errors.amount_due}>
            <Input id="pay-due" inputMode="decimal" value={values.amount_due} onChange={(e) => set("amount_due", e.target.value)} />
          </Field>
          <Field label="Payment date" htmlFor="pay-date" required error={errors.payment_date}>
            <Input id="pay-date" type="date" value={values.payment_date} onChange={(e) => set("payment_date", e.target.value)} />
          </Field>
          <Field label="Method" htmlFor="pay-method" error={errors.payment_method}>
            <Input id="pay-method" placeholder="Bank transfer, Telebirr…" value={values.payment_method} onChange={(e) => set("payment_method", e.target.value)} />
          </Field>
          <Field label="Reference" htmlFor="pay-ref" error={errors.payment_reference}>
            <Input id="pay-ref" value={values.payment_reference} onChange={(e) => set("payment_reference", e.target.value)} />
          </Field>
          <Field label="Receipt" htmlFor="pay-receipt" error={errors.receipt} hint="PDF or image, up to 10 MB." className="sm:col-span-2">
            <Input id="pay-receipt" type="file" accept="application/pdf,image/*" onChange={(e) => setReceipt(e.target.files?.[0] ?? null)} />
          </Field>
          <Field label="Internal notes" htmlFor="pay-notes" error={errors.internal_notes} className="sm:col-span-2">
            <Textarea id="pay-notes" rows={2} value={values.internal_notes} onChange={(e) => set("internal_notes", e.target.value)} />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={pending}>
            {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Record payment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
