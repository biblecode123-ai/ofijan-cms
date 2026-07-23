"use client";

import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Settings } from "lucide-react";

export default function BISettingsPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Settings className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold text-slate-900">Business Intelligence Settings</h1>
      </div>
      <p className="text-slate-500 mt-1 -mt-4">Configure business intelligence module settings.</p>
      <Card>
        <CardContent className="py-16 text-center text-slate-400 text-sm">
          Settings are coming soon. This feature will allow configuration of API connections, crawling schedules, and notification preferences.
        </CardContent>
      </Card>
    </div>
  );
}
