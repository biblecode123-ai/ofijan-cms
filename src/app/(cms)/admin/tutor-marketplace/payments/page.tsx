"use client";

import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  DollarSign, RefreshCw, CreditCard,
} from "lucide-react";

export default function PaymentsPage() {
  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <DollarSign className="h-6 w-6 text-[#594fb6]" />
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Payments</h1>
          </div>
          <p className="text-slate-500 font-medium text-sm mt-0.5">Tutor payment records and transaction history</p>
        </div>
      </div>
      <Card>
        <CardContent className="py-16 text-center">
          <CreditCard className="h-12 w-12 text-slate-200 mx-auto mb-3" />
          <p className="text-slate-900 font-bold text-lg">Payment Management</p>
          <p className="text-slate-500 text-sm mt-1 max-w-md mx-auto">
            Payment tracking, invoicing, and transaction history for tutor sessions.
            Coming soon.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
