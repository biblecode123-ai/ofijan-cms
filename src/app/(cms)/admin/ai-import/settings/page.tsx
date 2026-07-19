"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  ArrowLeft,
  Save,
  Brain,
  Gauge,
  Puzzle,
  Languages,
  FileSearch,
  Smartphone,
  Sparkles,
  RefreshCw,
  Sliders,
} from "lucide-react";
import { cn } from "@/lib/utils";

const SETTINGS_SECTIONS = [
  {
    id: "provider",
    title: "AI Provider",
    icon: Brain,
    description: "Configure the AI service provider and model settings.",
    gradient: "from-purple-500 to-violet-500",
  },
  {
    id: "processing",
    title: "Processing",
    icon: Gauge,
    description: "Configure chunk size, retry limits, and duplicate detection.",
    gradient: "from-blue-500 to-indigo-500",
  },
  {
    id: "generation",
    title: "Question Generation",
    icon: Sparkles,
    description: "Configure explanation generation, translation, and OCR settings.",
    gradient: "from-emerald-500 to-teal-500",
  },
  {
    id: "templates",
    title: "Prompt Templates",
    icon: FileSearch,
    description: "Customize AI prompt templates for extraction and generation.",
    gradient: "from-amber-500 to-orange-500",
  },
];

export default function AISettingsPage() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState({
    provider: "openai",
    model: "gpt-4",
    temperature: 0.3,
    chunk_size: 2000,
    retry_count: 3,
    duplicate_threshold: 0.85,
    generate_explanation: true,
    enable_translation: false,
    enable_ocr: true,
    extract_existing: true,
    generate_from_content: true,
  });

  const update = (key: string, value: any) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await new Promise((r) => setTimeout(r, 1000));
      toast.success("Settings saved successfully");
    } catch {
      toast.error("Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => router.push("/admin/ai-import")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-lg font-bold text-slate-900">AI Settings</h1>
            <p className="text-xs text-slate-500">Configure AI provider, model, and processing preferences.</p>
          </div>
        </div>
        <Button size="sm" onClick={handleSave} disabled={saving}>
          {saving ? <><RefreshCw className="h-4 w-4 mr-1.5 animate-spin" /> Saving...</> : <><Save className="h-4 w-4 mr-1.5" /> Save Settings</>}
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {SETTINGS_SECTIONS.map((section) => (
          <Card
            key={section.id}
            className="border-0 bg-white shadow-lg shadow-slate-200/50 overflow-hidden cursor-pointer hover:shadow-xl transition-all"
          >
            <div className={cn("h-1 bg-gradient-to-r", section.gradient)} />
            <div className="p-5">
              <div className="flex items-center gap-3 mb-3">
                <div className={cn("h-9 w-9 rounded-xl flex items-center justify-center bg-gradient-to-br", section.gradient)}>
                  <section.icon className="h-4 w-4 text-white" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{section.title}</h3>
                  <p className="text-[11px] text-slate-400">{section.description}</p>
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Card className="border-0 bg-white shadow-lg shadow-slate-200/50 overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Brain className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-slate-900">Provider & Model</h3>
          </div>
        </div>
        <div className="p-5 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-600">Provider</Label>
              <Select value={settings.provider} onValueChange={(v) => update("provider", v)}>
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="openai">OpenAI</SelectItem>
                  <SelectItem value="anthropic">Anthropic</SelectItem>
                  <SelectItem value="google">Google AI</SelectItem>
                  <SelectItem value="together">Together AI</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-600">Model</Label>
              <Select value={settings.model} onValueChange={(v) => update("model", v)}>
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="gpt-4">GPT-4</SelectItem>
                  <SelectItem value="gpt-4-turbo">GPT-4 Turbo</SelectItem>
                  <SelectItem value="gpt-3.5-turbo">GPT-3.5 Turbo</SelectItem>
                  <SelectItem value="claude-3-opus">Claude 3 Opus</SelectItem>
                  <SelectItem value="claude-3-sonnet">Claude 3 Sonnet</SelectItem>
                  <SelectItem value="gemini-pro">Gemini Pro</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-600">Temperature</Label>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  value={settings.temperature}
                  onChange={(e) => update("temperature", Number(e.target.value))}
                  className="h-9 text-sm"
                  min={0}
                  max={1}
                  step={0.1}
                />
                <span className="text-xs text-slate-400 w-12">0 - 1</span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      <Card className="border-0 bg-white shadow-lg shadow-slate-200/50 overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-slate-900">Processing</h3>
          </div>
        </div>
        <div className="p-5 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-600">Chunk Size (chars)</Label>
              <Input
                type="number"
                value={settings.chunk_size}
                onChange={(e) => update("chunk_size", Number(e.target.value))}
                className="h-9 text-sm"
                min={500}
                max={10000}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-600">Max Retry Count</Label>
              <Input
                type="number"
                value={settings.retry_count}
                onChange={(e) => update("retry_count", Number(e.target.value))}
                className="h-9 text-sm"
                min={0}
                max={10}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-600">Duplicate Threshold</Label>
              <Input
                type="number"
                value={settings.duplicate_threshold}
                onChange={(e) => update("duplicate_threshold", Number(e.target.value))}
                className="h-9 text-sm"
                min={0}
                max={1}
                step={0.05}
              />
            </div>
          </div>
        </div>
      </Card>

      <Card className="border-0 bg-white shadow-lg shadow-slate-200/50 overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Puzzle className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-slate-900">Generation Features</h3>
          </div>
        </div>
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              { key: "generate_explanation", label: "Explanation Generation", desc: "Auto-generate explanations for each question" },
              { key: "enable_translation", label: "Enable Translation", desc: "Translate questions to multiple languages" },
              { key: "enable_ocr", label: "OCR (Image Text Extraction)", desc: "Extract text from images in documents" },
              { key: "extract_existing", label: "Extract Existing Questions", desc: "Find and extract pre-existing questions in documents" },
              { key: "generate_from_content", label: "Generate From Content", desc: "Create new questions from document content" },
            ].map(({ key, label, desc }) => (
              <label key={key} className="flex items-start gap-3 p-3 rounded-xl border border-slate-100 hover:border-slate-200 transition-colors cursor-pointer">
                <Switch
                  checked={(settings as any)[key]}
                  onCheckedChange={(v) => update(key, v)}
                  className="mt-0.5 data-[state=checked]:bg-primary"
                />
                <div>
                  <p className="text-sm font-medium text-slate-900">{label}</p>
                  <p className="text-[11px] text-slate-400">{desc}</p>
                </div>
              </label>
            ))}
          </div>
        </div>
      </Card>

      <Card className="border-0 bg-white shadow-lg shadow-slate-200/50 overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <FileSearch className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-slate-900">Prompt Templates</h3>
          </div>
        </div>
        <div className="p-5 space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-600">Extraction Prompt</Label>
            <textarea
              className="w-full min-h-[100px] rounded-lg border border-slate-200 p-3 text-xs font-mono text-slate-700 resize-y focus:outline-none focus:ring-2 focus:ring-primary/30"
              defaultValue="Extract all exam questions from the following text. For each question, identify: question text, options (if multiple choice), correct answer, difficulty level, and topic. Return as structured JSON."
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-600">Generation Prompt</Label>
            <textarea
              className="w-full min-h-[100px] rounded-lg border border-slate-200 p-3 text-xs font-mono text-slate-700 resize-y focus:outline-none focus:ring-2 focus:ring-primary/30"
              defaultValue="Based on the following educational content, generate exam questions. Create a mix of difficulty levels covering key concepts. Include multiple choice, true/false, and short answer questions."
            />
          </div>
        </div>
      </Card>

      <div className="flex justify-end">
        <Button size="sm" onClick={handleSave} disabled={saving}>
          {saving ? <><RefreshCw className="h-4 w-4 mr-1.5 animate-spin" /> Saving...</> : <><Save className="h-4 w-4 mr-1.5" /> Save All Settings</>}
        </Button>
      </div>
    </div>
  );
}
