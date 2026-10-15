"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { adminApi } from "@/lib/api";
import { BarChart3 } from "lucide-react";

export default function BiSettingsPage() {
  const [analytics, setAnalytics] = useState<any>(null);

  useEffect(() => {
    adminApi.getDetailedAnalytics().then(setAnalytics).catch(console.error);
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold flex items-center gap-3">
        <BarChart3 className="h-8 w-8 text-teal-600" />
        Business Intelligence
      </h1>
      <Card>
        <CardContent className="p-6">
          <pre className="text-xs bg-slate-950 text-slate-50 p-4 rounded overflow-auto h-96">
            {JSON.stringify(analytics, null, 2)}
          </pre>
        </CardContent>
      </Card>
    </div>
  );
}
