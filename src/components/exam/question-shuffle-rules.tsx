"use client";

import React, { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { examApi, examShuffleApi } from "@/lib/api";
import { toast } from "sonner";
import { Shuffle, Settings2, Trash2, Save, RefreshCw, Eye, Lightbulb, CheckCircle2 } from "lucide-react";

interface QuestionShuffleRulesProps {
  examId: number;
  examTitle?: string;
}

interface QuestionShuffleRule {
  id?: number;
  exam_id: number;
  question_id: number;
  shuffle_options: boolean;
  option_groups?: Record<string, number[]>;
  keep_correct_position: boolean;
  shuffle_notes?: string;
  choice_positions?: Record<string, number>;
  position_constraints?: Record<string, any>;
  shuffle_strategy?: "random" | "weighted" | "pattern" | "fixed";
  shuffle_weights?: Record<string, number>;
  position_patterns?: Record<string, any>;
  preserve_relative_order: boolean;
  fixed_positions?: Record<string, number>;
  enable_adaptive_shuffling: boolean;
  adaptive_rules?: Record<string, any>;
  is_override?: boolean;
  summary?: string;
  created_by?: number;
  question?: {
    id: number;
    question_text: string;
    question_type: string;
    options_count: number;
  };
  creator?: {
    id: number;
    name: string;
    role: string;
  };
  effective_settings?: any;
}

export function QuestionShuffleRules({ examId, examTitle }: QuestionShuffleRulesProps) {
  const [rules, setRules] = useState<QuestionShuffleRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [previewData, setPreviewData] = useState<any>(null);
  const [studentId, setStudentId] = useState<number | null>(null);

  useEffect(() => {
    fetchRules();
  }, [examId]);

  const fetchRules = async () => {
    try {
      setLoading(true);
      const data = await examShuffleApi.getQuestionRules(examId);
      setRules(data);
    } catch (error: any) {
      console.error("Error fetching question shuffle rules:", error);
      toast.error("Failed to load question shuffle rules");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveRule = async (rule: QuestionShuffleRule) => {
    try {
      setSaving(true);
      const data = {
        shuffle_options: rule.shuffle_options,
        option_groups: rule.option_groups,
        keep_correct_position: rule.keep_correct_position,
        shuffle_notes: rule.shuffle_notes,
        choice_positions: rule.choice_positions,
        position_constraints: rule.position_constraints,
        shuffle_strategy: rule.shuffle_strategy,
        shuffle_weights: rule.shuffle_weights,
        position_patterns: rule.position_patterns,
        preserve_relative_order: rule.preserve_relative_order,
        fixed_positions: rule.fixed_positions,
        enable_adaptive_shuffling: rule.enable_adaptive_shuffling,
        adaptive_rules: rule.adaptive_rules,
      };

      await examShuffleApi.saveQuestionRule(examId, rule.question_id, data);
      toast.success("Question shuffle rule saved successfully");
      fetchRules();
    } catch (error: any) {
      console.error("Error saving question shuffle rule:", error);
      toast.error(error.message || "Failed to save question shuffle rule");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRule = async (questionId: number) => {
    if (!confirm("Are you sure you want to delete this shuffle rule?")) {
      return;
    }

    try {
      await examShuffleApi.deleteQuestionRule(examId, questionId);
      toast.success("Question shuffle rule deleted successfully");
      fetchRules();
    } catch (error: any) {
      console.error("Error deleting question shuffle rule:", error);
      toast.error("Failed to delete question shuffle rule");
    }
  };

  const handleGetSuggestedStrategy = async (questionId: number) => {
    try {
      const data = await examShuffleApi.getSuggestedStrategy(examId, questionId);
      toast.success(`Suggested strategy: ${data.suggested_strategy}. ${data.reason}`);
    } catch (error: any) {
      console.error("Error getting suggested strategy:", error);
      toast.error("Failed to get suggested strategy");
    }
  };

  const handleGeneratePreview = async (questionId: number) => {
    if (!studentId) {
      toast.error("Please enter a student ID for preview");
      return;
    }

    try {
      const data = await examShuffleApi.generateAdvancedPreview(examId, questionId, studentId);
      setPreviewData(data);
      setShowPreview(true);
      toast.success("Preview generated successfully");
    } catch (error: any) {
      console.error("Error generating preview:", error);
      toast.error("Failed to generate preview");
    }
  };

  const handleValidateConfig = async (questionId: number) => {
    try {
      const data = await examShuffleApi.validateAdvancedConfig(examId, questionId);
      if (data.valid) {
        toast.success("Configuration is valid");
      } else {
        toast.error(`Configuration errors: ${data.errors.join(", ")}`);
      }
    } catch (error: any) {
      console.error("Error validating config:", error);
      toast.error("Failed to validate configuration");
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
          <CardTitle className="flex items-center gap-2">
            <Shuffle className="h-5 w-5" />
            Question Shuffle Rules
          </CardTitle>
          <CardDescription>
            Configure advanced shuffle rules for individual questions
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {rules.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              <Settings2 className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>No question shuffle rules configured</p>
              <p className="text-sm">Add rules to customize shuffling for specific questions</p>
            </div>
          ) : (
            <div className="space-y-4">
              {rules.map((rule) => (
                <QuestionRuleCard
                  key={rule.id || rule.question_id}
                  rule={rule}
                  onSave={handleSaveRule}
                  onDelete={handleDeleteRule}
                  onGetSuggestedStrategy={handleGetSuggestedStrategy}
                  onGeneratePreview={handleGeneratePreview}
                  onValidateConfig={handleValidateConfig}
                  studentId={studentId}
                  setStudentId={setStudentId}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Preview Modal */}
      {showPreview && previewData && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Eye className="h-5 w-5" />
                Shuffle Preview
              </CardTitle>
              <Button variant="outline" size="sm" onClick={() => setShowPreview(false)}>
                Close
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="bg-slate-50 rounded-lg p-4">
                <p className="text-sm font-medium text-slate-700">Configuration Summary</p>
                <p className="text-sm text-slate-600">{previewData.configuration_summary}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-medium text-slate-700 mb-2">Original Order</p>
                  {previewData.preview?.original?.map((option: any) => (
                    <div key={option.id} className="bg-slate-50 rounded p-2 mb-2">
                      <span className="font-medium">ID: {option.id}</span>
                      <span className="ml-2 text-sm">{option.option_text}</span>
                      {option.is_correct && (
                        <Badge className="ml-2" variant="default">
                          Correct
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-700 mb-2">Shuffled Order</p>
                  {previewData.preview?.shuffled?.map((option: any) => (
                    <div key={option.id} className="bg-green-50 rounded p-2 mb-2">
                      <span className="font-medium">ID: {option.id}</span>
                      <span className="ml-2 text-sm">{option.option_text}</span>
                      {option.is_correct && (
                        <Badge className="ml-2" variant="default">
                          Correct
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {previewData.preview?.summary && (
                <div className="bg-slate-50 rounded-lg p-4">
                  <p className="text-sm font-medium text-slate-700 mb-2">Summary</p>
                  <div className="space-y-1 text-sm text-slate-600">
                    <p>Total Changes: {previewData.preview.summary.total_changes}</p>
                    <p>Correct Answer Moved: {previewData.preview.summary.correct_answer_moved ? "Yes" : "No"}</p>
                    <p>Strategy Used: {previewData.preview.summary.strategy_used}</p>
                    <p>Has Fixed Positions: {previewData.preview.summary.has_fixed_positions ? "Yes" : "No"}</p>
                    <p>Has Constraints: {previewData.preview.summary.has_constraints ? "Yes" : "No"}</p>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

interface QuestionRuleCardProps {
  rule: QuestionShuffleRule;
  onSave: (rule: QuestionShuffleRule) => void;
  onDelete: (questionId: number) => void;
  onGetSuggestedStrategy: (questionId: number) => void;
  onGeneratePreview: (questionId: number) => void;
  onValidateConfig: (questionId: number) => void;
  studentId: number | null;
  setStudentId: (id: number | null) => void;
}

function QuestionRuleCard({
  rule,
  onSave,
  onDelete,
  onGetSuggestedStrategy,
  onGeneratePreview,
  onValidateConfig,
  studentId,
  setStudentId,
}: QuestionRuleCardProps) {
  const [localRule, setLocalRule] = useState<QuestionShuffleRule>(rule);
  const [expanded, setExpanded] = useState(false);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <CardTitle className="text-base">
              Question ID: {rule.question_id}
            </CardTitle>
            <CardDescription className="text-xs">
              {rule.question?.question_text?.substring(0, 100)}...
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setExpanded(!expanded)}>
              {expanded ? "Collapse" : "Expand"}
            </Button>
          </div>
        </div>
      </CardHeader>
      {expanded && (
        <CardContent className="space-y-4">
          {/* Basic Settings */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor={`shuffle_options_${rule.question_id}`}>Shuffle Options</Label>
                <p className="text-xs text-slate-500">Randomize answer choices</p>
              </div>
              <Switch
                id={`shuffle_options_${rule.question_id}`}
                checked={localRule.shuffle_options}
                onCheckedChange={(checked) =>
                  setLocalRule({ ...localRule, shuffle_options: checked })
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor={`keep_correct_${rule.question_id}`}>Keep Correct Position</Label>
                <p className="text-xs text-slate-500">Keep correct answer in original position</p>
              </div>
              <Switch
                id={`keep_correct_${rule.question_id}`}
                checked={localRule.keep_correct_position}
                onCheckedChange={(checked) =>
                  setLocalRule({ ...localRule, keep_correct_position: checked })
                }
              />
            </div>

            {/* Shuffle Strategy */}
            <div className="space-y-2">
              <Label>Shuffle Strategy</Label>
              <Select
                value={localRule.shuffle_strategy || "random"}
                onValueChange={(value: "random" | "weighted" | "pattern" | "fixed") =>
                  setLocalRule({ ...localRule, shuffle_strategy: value })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="random">Random</SelectItem>
                  <SelectItem value="weighted">Weighted</SelectItem>
                  <SelectItem value="pattern">Pattern</SelectItem>
                  <SelectItem value="fixed">Fixed Positions</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea
                value={localRule.shuffle_notes || ""}
                onChange={(e) =>
                  setLocalRule({ ...localRule, shuffle_notes: e.target.value })
                }
                placeholder="Add notes about this shuffle rule..."
                rows={2}
              />
            </div>
          </div>

          {/* Summary */}
          {localRule.summary && (
            <div className="bg-slate-50 rounded-lg p-3">
              <p className="text-xs font-medium text-slate-700">Summary</p>
              <p className="text-xs text-slate-600">{localRule.summary}</p>
            </div>
          )}

          {/* Badges */}
          <div className="flex gap-2 flex-wrap">
            <Badge variant={localRule.shuffle_options ? "default" : "secondary"}>
              {localRule.shuffle_options ? "Options Shuffled" : "No Shuffle"}
            </Badge>
            <Badge variant={localRule.keep_correct_position ? "default" : "secondary"}>
              {localRule.keep_correct_position ? "Keep Correct" : "Move Correct"}
            </Badge>
            {localRule.shuffle_strategy && (
              <Badge variant="outline">{localRule.shuffle_strategy}</Badge>
            )}
            {localRule.is_override && (
              <Badge variant="destructive">Override</Badge>
            )}
          </div>

          {/* Student ID Input */}
          <div className="space-y-2">
            <Label>Student ID for Preview</Label>
            <Input
              type="number"
              placeholder="Enter Student ID"
              value={studentId || ""}
              onChange={(e) => setStudentId(e.target.value ? parseInt(e.target.value) : null)}
            />
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2 flex-wrap">
            <Button size="sm" onClick={() => onSave(localRule)}>
              <Save className="h-4 w-4 mr-1" />
              Save
            </Button>
            <Button size="sm" variant="outline" onClick={() => onGetSuggestedStrategy(rule.question_id)}>
              <Lightbulb className="h-4 w-4 mr-1" />
              Suggest Strategy
            </Button>
            <Button size="sm" variant="outline" onClick={() => onGeneratePreview(rule.question_id)}>
              <Eye className="h-4 w-4 mr-1" />
              Preview
            </Button>
            <Button size="sm" variant="outline" onClick={() => onValidateConfig(rule.question_id)}>
              <CheckCircle2 className="h-4 w-4 mr-1" />
              Validate
            </Button>
            <Button size="sm" variant="destructive" onClick={() => onDelete(rule.question_id)}>
              <Trash2 className="h-4 w-4 mr-1" />
              Delete
            </Button>
          </div>
        </CardContent>
      )}
    </Card>
  );
}
