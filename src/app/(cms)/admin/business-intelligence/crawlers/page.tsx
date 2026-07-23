"use client";

import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Bot } from "lucide-react";

export default function BICrawlersPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Bot className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold text-slate-900">Crawlers</h1>
      </div>
      <p className="text-slate-500 mt-1 -mt-4">Manage data crawlers and scraping configurations.</p>
      <Card>
        <CardContent className="py-16 text-center text-slate-400 text-sm">
          Crawler management is coming soon. This feature will allow you to configure and monitor data crawlers.
        </CardContent>
      </Card>
    </div>
  );
}
