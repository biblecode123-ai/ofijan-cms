"use client";

import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Globe } from "lucide-react";

export default function BIWebsitesPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Globe className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold text-slate-900">Website Monitoring</h1>
      </div>
      <p className="text-slate-500 mt-1 -mt-4">Monitor competitor websites for changes and updates.</p>
      <Card>
        <CardContent className="py-16 text-center text-slate-400 text-sm">
          Website monitoring is coming soon. This feature will track competitor website changes, updates, and content.
        </CardContent>
      </Card>
    </div>
  );
}
