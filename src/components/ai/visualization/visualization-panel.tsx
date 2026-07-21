"use client";

import React, { useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { VisualizationRenderer } from "./visualization-renderer";
import type { VisualizationData } from "./types";
import {
  Sparkles,
  Loader2,
  RefreshCw,
  Eye,
  EyeOff,
  ImageIcon,
} from "lucide-react";

interface VisualizationPanelProps {
  questionId: number;
  initialData?: VisualizationData | null;
  generated?: boolean;
  onGenerate?: (data: VisualizationData) => void;
}

export function VisualizationPanel({
  questionId,
  initialData,
  generated = false,
  onGenerate,
}: VisualizationPanelProps) {
  const [data, setData] = useState<VisualizationData | null>(initialData || null);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(generated);

  const handleGenerate = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("auth_token");
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || "https://ofijan.barakaagroplc.com/api/v1"}/visualization/question/${questionId}/generate`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        }
      );

      if (!res.ok) throw new Error("Failed to generate visualization");

      const json = await res.json();
      const vizData = json.data;
      setData(vizData);
      setExpanded(true);
      toast.success("Visualization generated!");
      onGenerate?.(vizData);
    } catch (err) {
      toast.error("Failed to generate visualization");
    } finally {
      setLoading(false);
    }
  }, [questionId, onGenerate]);

  if (!data && !loading) {
    return (
      <Card className="border border-dashed border-slate-200">
        <CardContent className="p-4 flex flex-col items-center justify-center gap-3">
          <Sparkles className="h-8 w-8 text-slate-300" />
          <p className="text-xs text-slate-400 text-center">
            No visualization generated yet
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={handleGenerate}
            className="h-8 text-xs"
          >
            <Sparkles className="h-3.5 w-3.5 mr-1.5" />
            Generate Visualization
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (loading) {
    return (
      <Card className="border border-slate-200">
        <CardContent className="p-6 flex flex-col items-center justify-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-xs text-slate-500">Generating visualization...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border border-slate-200 overflow-hidden">
      <CardHeader className="p-3 bg-slate-50/50 border-b border-slate-100 flex flex-row items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          <CardTitle className="text-xs font-semibold">Educational Visualization</CardTitle>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? (
              <EyeOff className="h-3.5 w-3.5" />
            ) : (
              <Eye className="h-3.5 w-3.5" />
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={handleGenerate}
            disabled={loading}
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </CardHeader>
      {expanded && data && (
        <CardContent className="p-0">
          <VisualizationRenderer data={data} />
        </CardContent>
      )}
    </Card>
  );
}
