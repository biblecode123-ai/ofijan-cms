"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import { aiSettingsApi, type AIPromptTemplate } from "@/lib/ai-settings-api";
import { RefreshCw, Plus, Edit, Trash2, FileText, Layers, Terminal, Copy, CheckCircle, Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

const FEATURE_LABELS: Record<string, string> = {
  "question-explanation": "Question Explanation",
  "content-analysis": "Content Analysis",
  "question-generation": "Question Generation",
  "question-extraction": "Question Extraction",
  "exam-analysis": "Exam Analysis",
  "hint-generation": "Hint Generation",
  "adaptive-learning": "Adaptive Learning",
  "content-enhancement": "Content Enhancement",
  "bulk-categorize": "Bulk Categorize",
  "ai-suggestions": "AI Suggestions",
  "study-plan-generation": "Study Plan Generation",
  "curriculum-blueprint": "Curriculum Blueprint",
};

const FEATURE_OPTIONS = Object.keys(FEATURE_LABELS);

export default function AIPromptManagementTab() {
  const [prompts, setPrompts] = useState<AIPromptTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingPrompt, setEditingPrompt] = useState<Partial<AIPromptTemplate> | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const data = await aiSettingsApi.listPrompts();
      setPrompts(Array.isArray(data) ? data : []);
    } catch (error: any) {
      console.error("Failed to load prompts:", error);
      toast.error(error?.message || "Failed to load prompt templates");
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setEditingPrompt({
      feature: "",
      title: "",
      system_prompt: "",
      user_prompt: "",
      variables: [],
      enabled: true,
    });
    setIsNew(true);
    setIsDialogOpen(true);
  };

  const handleEdit = (prompt: AIPromptTemplate) => {
    setEditingPrompt({ ...prompt, variables: prompt.variables || [] });
    setIsNew(false);
    setIsDialogOpen(true);
  };

  const handleSave = async () => {
    if (!editingPrompt) return;
    try {
      if (isNew) {
        await aiSettingsApi.createPrompt(editingPrompt as any);
        toast.success("Prompt template created");
      } else if (editingPrompt.id) {
        await aiSettingsApi.updatePrompt(editingPrompt.id, editingPrompt);
        toast.success("Prompt template updated");
      }
      setIsDialogOpen(false);
      loadData();
    } catch (error: any) {
      toast.error(error?.message || "Failed to save prompt template");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this prompt template?")) return;
    try {
      await aiSettingsApi.deletePrompt(id);
      toast.success("Prompt template deleted");
      loadData();
    } catch (error: any) {
      toast.error(error?.message || "Failed to delete prompt template");
    }
  };

  const handleToggle = async (id: string) => {
    try {
      await aiSettingsApi.togglePrompt(id);
      toast.success("Prompt status updated");
      loadData();
    } catch (error: any) {
      toast.error(error?.message || "Failed to toggle prompt");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-slate-900">Prompt Templates</h3>
          <p className="text-sm text-slate-500">Manage AI prompt templates with versioning and variables</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={loadData} className="rounded-xl border-slate-200">
            <RefreshCw className="h-4 w-4 mr-2" /> Refresh
          </Button>
          <Button size="sm" onClick={handleCreate} className="bg-purple-600 hover:bg-purple-700 text-white rounded-xl">
            <Plus className="h-4 w-4 mr-2" /> Add Prompt
          </Button>
        </div>
      </div>

      <Card className="border-slate-200 shadow-sm rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-slate-50/50">
              <TableRow>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Title</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Feature</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Version</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Variables</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Enabled</TableHead>
                <TableHead className="text-[10px] uppercase tracking-widest font-bold text-slate-400 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-48 text-center text-slate-400">
                    <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2" />
                    Loading prompts...
                  </TableCell>
                </TableRow>
              ) : prompts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-48 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <FileText className="h-8 w-8 text-slate-300" />
                      <p className="text-slate-500 font-medium">No prompt templates</p>
                      <p className="text-xs text-slate-400">Create templates to customize AI behavior per feature</p>
                      <Button size="sm" onClick={handleCreate} className="mt-2 rounded-xl">
                        <Plus className="h-4 w-4 mr-2" /> Add Prompt
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                prompts.map((prompt) => (
                  <>
                    <TableRow
                      key={prompt.id}
                      className="hover:bg-slate-50/50 cursor-pointer"
                      onClick={() => setExpandedId(expandedId === prompt.id ? null : prompt.id)}
                    >
                      <TableCell className="py-3">
                        <div className="font-semibold text-slate-900">{prompt.title}</div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-100">
                          {FEATURE_LABELS[prompt.feature] || prompt.feature}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-mono bg-slate-50">
                          v{prompt.version}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {prompt.variables && prompt.variables.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {prompt.variables.map((v) => (
                              <Badge key={v} variant="outline" className="text-[9px] bg-amber-50 text-amber-600 border-amber-100 font-mono">
                                {`{${v}}`}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">None</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={prompt.enabled}
                          onCheckedChange={() => handleToggle(prompt.id)}
                          className="data-[state=checked]:bg-emerald-500 scale-75"
                          onClick={(e) => e.stopPropagation()}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEdit(prompt)}>
                            <Edit className="h-4 w-4 text-slate-400" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-red-400 hover:text-red-600" onClick={() => handleDelete(prompt.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                    {expandedId === prompt.id && (
                      <TableRow key={`${prompt.id}-expanded`}>
                        <TableCell colSpan={6} className="bg-slate-50/30 p-4">
                          <div className="grid gap-4 md:grid-cols-2">
                            <div>
                              <Label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 block">System Prompt</Label>
                              <pre className="text-xs font-mono bg-white border border-slate-200 rounded-lg p-3 max-h-32 overflow-y-auto whitespace-pre-wrap">
                                {prompt.system_prompt || "—"}
                              </pre>
                            </div>
                            <div>
                              <Label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 block">User Prompt</Label>
                              <pre className="text-xs font-mono bg-white border border-slate-200 rounded-lg p-3 max-h-32 overflow-y-auto whitespace-pre-wrap">
                                {prompt.user_prompt || "—"}
                              </pre>
                            </div>
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Add/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[650px] rounded-2xl p-0 overflow-hidden">
          <div className="bg-purple-600 p-6 text-white">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold">{isNew ? "Add" : "Edit"} Prompt Template</DialogTitle>
              <DialogDescription className="text-purple-200 text-sm">Configure a prompt template for an AI feature</DialogDescription>
            </DialogHeader>
          </div>
          {editingPrompt && (
            <div className="p-6 space-y-5 max-h-[65vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Title</Label>
                  <Input
                    value={editingPrompt.title || ""}
                    onChange={(e) => setEditingPrompt({ ...editingPrompt, title: e.target.value })}
                    placeholder="e.g., Basic Explanation Prompt"
                    className="h-10 rounded-lg border-slate-200"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Feature</Label>
                  <Select
                    value={editingPrompt.feature}
                    onValueChange={(val) => setEditingPrompt({ ...editingPrompt, feature: val })}
                  >
                    <SelectTrigger className="h-10 rounded-lg border-slate-200">
                      <SelectValue placeholder="Select feature" />
                    </SelectTrigger>
                    <SelectContent>
                      {FEATURE_OPTIONS.map((f) => (
                        <SelectItem key={f} value={f}>{FEATURE_LABELS[f] || f}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">System Prompt</Label>
                <Textarea
                  value={editingPrompt.system_prompt || ""}
                  onChange={(e) => setEditingPrompt({ ...editingPrompt, system_prompt: e.target.value })}
                  className="rounded-lg border-slate-200 font-mono text-xs min-h-[120px] resize-y"
                  placeholder="You are an AI assistant specialized in educational content..."
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">User Prompt</Label>
                <Textarea
                  value={editingPrompt.user_prompt || ""}
                  onChange={(e) => setEditingPrompt({ ...editingPrompt, user_prompt: e.target.value })}
                  className="rounded-lg border-slate-200 font-mono text-xs min-h-[120px] resize-y"
                  placeholder="Explain the following question in detail..."
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Variables (comma-separated)</Label>
                <Input
                  value={(editingPrompt.variables || []).join(", ")}
                  onChange={(e) =>
                    setEditingPrompt({
                      ...editingPrompt,
                      variables: e.target.value
                        .split(",")
                        .map((v) => v.trim())
                        .filter(Boolean),
                    })
                  }
                  placeholder="question, answer, difficulty, topic"
                  className="h-10 rounded-lg border-slate-200 font-mono text-xs"
                />
                <p className="text-xs text-slate-400">Use curly braces in prompts: {'{question}'}, {'{answer}'}</p>
              </div>

              <div className="flex items-center gap-2">
                <Switch
                  checked={editingPrompt.enabled ?? true}
                  onCheckedChange={(checked) => setEditingPrompt({ ...editingPrompt, enabled: checked })}
                  className="data-[state=checked]:bg-emerald-500"
                />
                <span className="text-sm font-medium text-slate-700">Enabled</span>
              </div>

              <DialogFooter className="pt-4 border-t border-slate-100">
                <Button variant="ghost" onClick={() => setIsDialogOpen(false)} className="rounded-lg">Cancel</Button>
                <Button onClick={handleSave} className="bg-purple-600 hover:bg-purple-700 text-white rounded-lg">
                  {isNew ? "Create Prompt" : "Save Changes"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
