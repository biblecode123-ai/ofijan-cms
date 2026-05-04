"use client";

import React from "react";
import { InstructionManager } from "@/components/admin/InstructionManager";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertCircle, Globe } from "lucide-react";

export default function GlobalInstructionsPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Global Instructions</h1>
          <p className="text-slate-500">Manage instructions that appear across all exams and questions by default.</p>
        </div>
      </div>

      <Card className="border-blue-100 shadow-sm">
        <CardHeader className="pb-3 border-b border-blue-50 bg-blue-50/50">
          <CardTitle className="flex items-center gap-2 text-blue-900 text-base font-bold">
            <Globe className="h-5 w-5 text-blue-600" />
            System-Wide Instructions
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4 space-y-6">
          <div className="p-4 bg-amber-50 border border-amber-100 rounded-lg flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5" />
            <div className="text-sm text-amber-800">
              <p className="font-bold mb-1">Important Note:</p>
              <p>Global instructions are aggregated and shown to students for <strong>every single question</strong> in the system. Use these for general rules like "Select the best answer" or "Calculators are not allowed".</p>
            </div>
          </div>

          <InstructionManager contextType="global" />
        </CardContent>
      </Card>
    </div>
  );
}
