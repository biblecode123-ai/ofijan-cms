"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { adminApi } from "@/lib/api";
import { Terminal } from "lucide-react";

export default function AiLogsPage() {
  const [logs, setLogs] = useState<any[]>([]);

  useEffect(() => {
    adminApi.getActivityLogs(50).then(setLogs).catch(console.error);
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold flex items-center gap-3">
        <Terminal className="h-8 w-8 text-rose-600" />
        AI Logs
      </h1>
      <Card>
        <CardContent className="p-6">
          <pre className="text-xs bg-slate-950 text-slate-50 p-4 rounded overflow-auto h-96">
            {JSON.stringify(logs, null, 2)}
          </pre>
        </CardContent>
      </Card>
    </div>
  );
}
