"use client";

import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { BarChart, TrendingUp } from "lucide-react";

export default function ReportsPage() {
  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <BarChart className="h-6 w-6 text-[#594fb6]" />
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Reports</h1>
          </div>
          <p className="text-slate-500 font-medium text-sm mt-0.5">Tutor marketplace analytics and reports</p>
        </div>
      </div>
      <Card>
        <CardContent className="py-16 text-center">
          <TrendingUp className="h-12 w-12 text-slate-200 mx-auto mb-3" />
          <p className="text-slate-900 font-bold text-lg">Analytics & Reports</p>
          <p className="text-slate-500 text-sm mt-1 max-w-md mx-auto">
            Comprehensive analytics and reporting for the Tutor Marketplace.
            Coming soon.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
