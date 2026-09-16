"use client";

import React, { useState, useCallback, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { VisualizationRenderer } from "./visualization-renderer";
import type { VisualizationData } from "./types";
import { visualizationApi, type QuestionVisualizationData } from "@/lib/api";
import {
  Sparkles,
  Loader2,
  RefreshCw,
  Eye,
  EyeOff,
  Trash2,
  Clock,
  CheckCircle2,
  AlertCircle,
  Zap,
  Timer,
} from "lucide-react";

interface VisualizationPanelProps {
  questionId: number;
  initialData?: VisualizationData | null;
  generated?: boolean;
  onGenerate?: (data: VisualizationData) => void;
  onDelete?: () => void;
  compact?: boolean;
}

export function VisualizationPanel({
  questionId,
  initialData,
  generated = false,
  onGenerate,
  onDelete,
  compact = false,
}: VisualizationPanelProps) {
  const [data, setData] = useState<VisualizationData | null>(initialData || null);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [expanded, setExpanded] = useState(generated);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [status, setStatus] = useState<string>(
    initialData?.status || (generated ? "completed" : "idle")
  );

  useEffect(() => {
    if (initialData) {
      setData(initialData);
      setStatus(initialData.status || "completed");
    }
  }, [initialData]);

  const handleGenerate = useCallback(async () => {
    setLoading(true);
    setStatus("processing");
    try {
      const apiData = await visualizationApi.generateForQuestion(questionId);
      // Convert QuestionVisualizationData to VisualizationData
      const vizData: VisualizationData = {
        id: apiData.id,
        question_id: apiData.question_id,
        concept: apiData.concept || "",
        learning_objective: apiData.learning_objective || "",
        visualization_type: apiData.visualization_type || "",
        requires_image: !!apiData.image_prompt,
        image_prompt: apiData.image_prompt,
        visualization_data: apiData.visualization_json || {},
        visualization_json: apiData.visualization_json,
        student_focus: apiData.student_focus || [],
        keywords: apiData.keywords || [],
        difficulty: "medium", // Default value since API doesn't provide it
        confidence: apiData.confidence || 0,
        status: apiData.status,
        ai_provider: apiData.ai_provider,
        ai_model: apiData.ai_model,
        generation_version: apiData.generation_version,
        generation_time_ms: apiData.generation_time_ms,
        error_message: apiData.error_message,
        created_at: apiData.created_at,
        updated_at: apiData.updated_at,
      };
      setData(vizData);
      setStatus("completed");
      setExpanded(true);
      toast.success("Visualization generated successfully!");
      onGenerate?.(vizData);
    } catch (err: any) {
      setStatus("failed");
      toast.error(err?.message || "Failed to generate visualization");
    } finally {
      setLoading(false);
    }
  }, [questionId, onGenerate]);

  const handleRegenerate = useCallback(async () => {
    setLoading(true);
    setStatus("processing");
    try {
      const apiData = await visualizationApi.regenerateForQuestion(questionId);
      // Convert QuestionVisualizationData to VisualizationData
      const vizData: VisualizationData = {
        id: apiData.id,
        question_id: apiData.question_id,
        concept: apiData.concept || "",
        learning_objective: apiData.learning_objective || "",
        visualization_type: apiData.visualization_type || "",
        requires_image: !!apiData.image_prompt,
        image_prompt: apiData.image_prompt,
        visualization_data: apiData.visualization_json || {},
        visualization_json: apiData.visualization_json,
        student_focus: apiData.student_focus || [],
        keywords: apiData.keywords || [],
        difficulty: "medium", // Default value since API doesn't provide it
        confidence: apiData.confidence || 0,
        status: apiData.status,
        ai_provider: apiData.ai_provider,
        ai_model: apiData.ai_model,
        generation_version: apiData.generation_version,
        generation_time_ms: apiData.generation_time_ms,
        error_message: apiData.error_message,
        created_at: apiData.created_at,
        updated_at: apiData.updated_at,
      };
      setData(vizData);
      setStatus("completed");
      setExpanded(true);
      toast.success("Visualization regenerated successfully!");
      onGenerate?.(vizData);
    } catch (err: any) {
      setStatus("failed");
      toast.error(err?.message || "Failed to regenerate visualization");
    } finally {
      setLoading(false);
    }
  }, [questionId, onGenerate]);

  const handleDelete = useCallback(async () => {
    setDeleting(true);
    try {
      await visualizationApi.deleteForQuestion(questionId);
      setData(null);
      setStatus("idle");
      setShowDeleteDialog(false);
      toast.success("Visualization deleted successfully!");
      onDelete?.();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete visualization");
    } finally {
      setDeleting(false);
    }
  }, [questionId, onDelete]);

  if (compact) {
    if (!data && !loading) {
      return (
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleGenerate}
            className="h-7 text-xs"
          >
            <Sparkles className="h-3 w-3 mr-1" />
            Generate Viz
          </Button>
        </div>
      );
    }

    if (loading) {
      return (
        <div className="flex items-center gap-2">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
          <span className="text-xs text-slate-500">Generating...</span>
        </div>
      );
    }

    return (
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6"
          onClick={() => setExpanded(!expanded)}
          title={expanded ? "Collapse" : "Expand"}
        >
          {expanded ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6"
          onClick={handleRegenerate}
          title="Regenerate"
        >
          <RefreshCw className="h-3 w-3" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 text-red-500 hover:text-red-600"
          onClick={() => setShowDeleteDialog(true)}
          title="Delete"
        >
          <Trash2 className="h-3 w-3" />
        </Button>

        {expanded && data && (
          <Dialog open={expanded} onOpenChange={setExpanded}>
            <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="text-sm">Educational Visualization</DialogTitle>
              </DialogHeader>
              <VisualizationRenderer data={data} />
            </DialogContent>
          </Dialog>
        )}

        <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete Visualization</DialogTitle>
              <DialogDescription>
                Are you sure you want to delete this visualization? This action cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowDeleteDialog(false)} disabled={deleting}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
                {deleting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Delete
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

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

  if (!data) return null;

  if (loading || status === "processing") {
    return (
      <Card className="border border-slate-200">
        <CardContent className="p-6 flex flex-col items-center justify-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-xs text-slate-500">Analyzing educational concept...</p>
          <p className="text-[10px] text-slate-400">Selecting best visualization method...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card className="border border-slate-200 overflow-hidden">
        <CardHeader className="p-3 bg-slate-50/50 border-b border-slate-100 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <CardTitle className="text-xs font-semibold">Educational Visualization</CardTitle>
            {data.generation_time_ms && (
              <Badge variant="secondary" className="text-[9px] font-normal gap-1">
                <Timer className="h-2.5 w-2.5" />
                {(data.generation_time_ms / 1000).toFixed(1)}s
              </Badge>
            )}
            {data.confidence && (
              <Badge variant="secondary" className="text-[9px] font-normal">
                {Math.round(data.confidence * 100)}% confidence
              </Badge>
            )}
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
              onClick={handleRegenerate}
              disabled={loading}
              title="Regenerate Visualization"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-red-500 hover:text-red-600"
              onClick={() => setShowDeleteDialog(true)}
              title="Delete Visualization"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </CardHeader>
        {expanded && data && (
          <CardContent className="p-0">
            <VisualizationRenderer data={data} />
          </CardContent>
        )}
      </Card>

      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Visualization</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this visualization? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)} disabled={deleting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
              {deleting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
