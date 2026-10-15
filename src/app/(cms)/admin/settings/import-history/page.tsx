"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { aiImportApi } from "@/lib/api";
import { History } from "lucide-react";

export default function ImportHistoryPage() {
  const [history, setHistory] = useState<any[]>([]);

  useEffect(() => {
    aiImportApi.getAll({ per_page: 20 }).then(data => setHistory(data.data || data)).catch(console.error);
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold flex items-center gap-3">
        <History className="h-8 w-8 text-indigo-600" />
        Import History
      </h1>
      <Card>
        <CardContent className="p-6">
          <ul className="space-y-2">
            {history.map((h: any) => (
              <li key={h.id} className="border-b py-2">{h.filename || h.id} - {h.status}</li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
