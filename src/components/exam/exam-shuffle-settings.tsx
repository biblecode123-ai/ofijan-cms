"use client";

import React, { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { examApi, examShuffleApi } from "@/lib/api";
import { toast } from "sonner";
import { Shuffle, Settings2, Trash2, Save, RefreshCw, Eye, BarChart3 } from "lucide-react";

interface ExamShuffleSettingsProps {
  examId: number;
  examTitle?: string;
}

interface ShuffleSettings {
  id?: number;
  exam_id: number;
  shuffle_questions: boolean;
  shuffle_options: boolean;
  shuffle_type: "all" | "specific" | "none";
  shuffle_specific_questions: number[];
  enabled: boolean;
  is_active: boolean;
  summary?: string;
  created_by?: number;
  created_at?: string;
  updated_at?: string;
}

export function ExamShuffleSettings({ examId, examTitle }: ExamShuffleSettingsProps) {
  const [settings, setSettings] = useState<ShuffleSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statistics, setStatistics] = useState<any>(null);
  const [showStatistics, setShowStatistics] = useState(false);
  const [specificQuestions, setSpecificQuestions] = useState<number[]>([]);

  useEffect(() => {
    fetchSettings();
  }, [examId]);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const data = await examShuffleApi.getSettings(examId);
      setSettings(data);
      if (data.shuffle_specific_questions) {
        setSpecificQuestions(data.shuffle_specific_questions);
      }
    } catch (error: any) {
      console.error("Error fetching shuffle settings:", error);
      toast.error("Failed to load shuffle settings");
    } finally {
      setLoading(false);
    }
  };

  const fetchStatistics = async () => {
    try {
      const data = await examShuffleApi.getStatistics(examId);
      setStatistics(data);
      setShowStatistics(true);
    } catch (error: any) {
      console.error("Error fetching shuffle statistics:", error);
      toast.error("Failed to load shuffle statistics");
    }
  };

  const handleSave = async () => {
    if (!settings) return;

    try {
      setSaving(true);
      const data = {
        shuffle_questions: settings.shuffle_questions,
        shuffle_options: settings.shuffle_options,
        shuffle_type: settings.shuffle_type,
        shuffle_specific_questions: settings.shuffle_type === "specific" ? specificQuestions : [],
        enabled: settings.enabled,
      };

      const result = await examShuffleApi.saveSettings(examId, data);
      setSettings(result);
      toast.success("Shuffle settings saved successfully");
      fetchSettings();
    } catch (error: any) {
      console.error("Error saving shuffle settings:", error);
      toast.error(error.message || "Failed to save shuffle settings");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete shuffle settings?")) {
      return;
    }

    try {
      await examShuffleApi.deleteSettings(examId);
      setSettings(null);
      setSpecificQuestions([]);
      toast.success("Shuffle settings deleted successfully");
    } catch (error: any) {
      console.error("Error deleting shuffle settings:", error);
      toast.error("Failed to delete shuffle settings");
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <RefreshCw className="h-6 w-6 animate-spin text-slate-400" />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Shuffle className="h-5 w-5" />
                Exam Shuffle Settings
              </CardTitle>
              <CardDescription>
                Configure question and option shuffling for anti-cheating
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={fetchStatistics}
              >
                <BarChart3 className="h-4 w-4 mr-2" />
                Statistics
              </Button>
              {settings && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleDelete}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {!settings ? (
            <div className="text-center py-8 text-slate-500">
              <Settings2 className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>No shuffle settings configured</p>
              <p className="text-sm">Enable shuffling to prevent cheating</p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Enable Shuffling */}
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="enabled">Enable Shuffling</Label>
                  <p className="text-sm text-slate-500">
                    Activate shuffle settings for this exam
                  </p>
                </div>
                <Switch
                  id="enabled"
                  checked={settings.enabled}
                  onCheckedChange={(checked) =>
                    setSettings({ ...settings, enabled: checked })
                  }
                />
              </div>

              {/* Shuffle Questions */}
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="shuffle_questions">Shuffle Questions</Label>
                  <p className="text-sm text-slate-500">
                    Randomize question order for each student
                  </p>
                </div>
                <Switch
                  id="shuffle_questions"
                  checked={settings.shuffle_questions}
                  onCheckedChange={(checked) =>
                    setSettings({ ...settings, shuffle_questions: checked })
                  }
                />
              </div>

              {/* Shuffle Options */}
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="shuffle_options">Shuffle Options</Label>
                  <p className="text-sm text-slate-500">
                    Randomize answer choices for each question
                  </p>
                </div>
                <Switch
                  id="shuffle_options"
                  checked={settings.shuffle_options}
                  onCheckedChange={(checked) =>
                    setSettings({ ...settings, shuffle_options: checked })
                  }
                />
              </div>

              {/* Shuffle Type */}
              <div className="space-y-2">
                <Label>Shuffle Type</Label>
                <Select
                  value={settings.shuffle_type}
                  onValueChange={(value: "all" | "specific" | "none") =>
                    setSettings({ ...settings, shuffle_type: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Questions</SelectItem>
                    <SelectItem value="specific">Specific Questions Only</SelectItem>
                    <SelectItem value="none">No Shuffling</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-sm text-slate-500">
                  {settings.shuffle_type === "all" && "Shuffle all questions in the exam"}
                  {settings.shuffle_type === "specific" && "Shuffle only selected questions"}
                  {settings.shuffle_type === "none" && "No shuffling will be applied"}
                </p>
              </div>

              {/* Summary */}
              {settings.summary && (
                <div className="bg-slate-50 rounded-lg p-4">
                  <p className="text-sm font-medium text-slate-700">Summary</p>
                  <p className="text-sm text-slate-600">{settings.summary}</p>
                </div>
              )}

              {/* Status Badges */}
              <div className="flex gap-2">
                <Badge variant={settings.enabled ? "default" : "secondary"}>
                  {settings.enabled ? "Enabled" : "Disabled"}
                </Badge>
                <Badge variant={settings.is_active ? "default" : "secondary"}>
                  {settings.is_active ? "Active" : "Inactive"}
                </Badge>
                <Badge variant="outline">
                  {settings.shuffle_type}
                </Badge>
              </div>
            </div>
          )}

          {/* Save Button */}
          {settings && (
            <div className="flex justify-end">
              <Button onClick={handleSave} disabled={saving}>
                {saving ? (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-2" />
                    Save Settings
                  </>
                )}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Statistics Card */}
      {showStatistics && statistics && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Shuffle Statistics
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div className="bg-slate-50 rounded-lg p-4">
                <p className="text-sm text-slate-500">Total Questions</p>
                <p className="text-2xl font-bold">{statistics.total_questions}</p>
              </div>
              <div className="bg-slate-50 rounded-lg p-4">
                <p className="text-sm text-slate-500">Shuffle Enabled</p>
                <p className="text-2xl font-bold">
                  {statistics.shuffle_enabled ? "Yes" : "No"}
                </p>
              </div>
              <div className="bg-slate-50 rounded-lg p-4">
                <p className="text-sm text-slate-500">Shuffle Active</p>
                <p className="text-2xl font-bold">
                  {statistics.shuffle_active ? "Yes" : "No"}
                </p>
              </div>
              <div className="bg-slate-50 rounded-lg p-4">
                <p className="text-sm text-slate-500">Shuffle Type</p>
                <p className="text-2xl font-bold capitalize">
                  {statistics.shuffle_type}
                </p>
              </div>
              <div className="bg-slate-50 rounded-lg p-4">
                <p className="text-sm text-slate-500">Specific Questions</p>
                <p className="text-2xl font-bold">
                  {statistics.specific_questions_count}
                </p>
              </div>
              <div className="bg-slate-50 rounded-lg p-4">
                <p className="text-sm text-slate-500">Question Rules</p>
                <p className="text-2xl font-bold">
                  {statistics.question_rules_count}
                </p>
              </div>
              <div className="bg-slate-50 rounded-lg p-4">
                <p className="text-sm text-slate-500">MCQ Questions</p>
                <p className="text-2xl font-bold">
                  {statistics.mcq_questions_count}
                </p>
              </div>
              <div className="bg-slate-50 rounded-lg p-4">
                <p className="text-sm text-slate-500">Advanced MCQ Rules</p>
                <p className="text-2xl font-bold">
                  {statistics.advanced_mcq_rules_count}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
