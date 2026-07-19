"use client";

import React from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Settings2, HelpCircle } from "lucide-react";
import type { ImportConfig } from "./types";

interface ImportConfigPanelProps {
  config: ImportConfig;
  onChange: (config: ImportConfig) => void;
  onStart: () => void;
  disabled?: boolean;
}

export function ImportConfigPanel({ config, onChange, disabled }: ImportConfigPanelProps) {
  const update = (key: keyof ImportConfig, value: any) => {
    onChange({ ...config, [key]: value });
  };

  return (
    <Card className="border-0 bg-white shadow-lg shadow-slate-200/50 overflow-hidden">
      <div className="p-5 border-b border-slate-100 flex items-center gap-2">
        <Settings2 className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-semibold text-slate-900">Import Configuration</h3>
      </div>
      <div className="p-5 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-600">Department</Label>
            <Select value={config.department} onValueChange={(v) => update("department", v)}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select department" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="computer_science">Computer Science</SelectItem>
                <SelectItem value="mathematics">Mathematics</SelectItem>
                <SelectItem value="physics">Physics</SelectItem>
                <SelectItem value="engineering">Engineering</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-600">Course</Label>
            <Select value={config.course} onValueChange={(v) => update("course", v)}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select course" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="dsa">Data Structures & Algorithms</SelectItem>
                <SelectItem value="ai">Artificial Intelligence</SelectItem>
                <SelectItem value="db">Database Systems</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-600">Chapter</Label>
            <Select value={config.chapter} onValueChange={(v) => update("chapter", v)}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select chapter" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="chapter1">Chapter 1</SelectItem>
                <SelectItem value="chapter2">Chapter 2</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-600">Topic</Label>
            <Select value={config.topic} onValueChange={(v) => update("topic", v)}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select topic" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="topic1">Topic 1</SelectItem>
                <SelectItem value="topic2">Topic 2</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-600">Question Type</Label>
            <Select value={config.question_type} onValueChange={(v) => update("question_type", v)}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select type" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="multiple_choice">Multiple Choice</SelectItem>
                <SelectItem value="true_false">True / False</SelectItem>
                <SelectItem value="short_answer">Short Answer</SelectItem>
                <SelectItem value="essay">Essay</SelectItem>
                <SelectItem value="matching">Matching</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-600">Language</Label>
            <Select value={config.language} onValueChange={(v) => update("language", v)}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select language" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="english">English</SelectItem>
                <SelectItem value="amharic">Amharic</SelectItem>
                <SelectItem value="afaan_oromo">Afaan Oromo</SelectItem>
                <SelectItem value="tigrigna">Tigrigna</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-3">
          <Label className="text-xs font-medium text-slate-600">Import Mode</Label>
          <div className="flex rounded-lg border border-slate-200 overflow-hidden">
            <button
              type="button"
              onClick={() => update("import_mode", "extract")}
              className={cn(
                "flex-1 px-4 py-2.5 text-xs font-medium transition-all",
                config.import_mode === "extract"
                  ? "bg-primary text-white shadow-sm"
                  : "bg-white text-slate-600 hover:bg-slate-50"
              )}
            >
              Extract Existing Questions
            </button>
            <button
              type="button"
              onClick={() => update("import_mode", "generate")}
              className={cn(
                "flex-1 px-4 py-2.5 text-xs font-medium transition-all",
                config.import_mode === "generate"
                  ? "bg-primary text-white shadow-sm"
                  : "bg-white text-slate-600 hover:bg-slate-50"
              )}
            >
              Generate Questions From Content
            </button>
          </div>
          <p className="text-[11px] text-slate-400">
            {config.import_mode === "extract"
              ? "AI will find and extract existing questions from your document."
              : "AI will read the content and generate new questions based on the material."}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-600">Difficulty Strategy</Label>
            <Select value={config.difficulty_strategy} onValueChange={(v) => update("difficulty_strategy", v)}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Auto" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">Auto Detect</SelectItem>
                <SelectItem value="easy">Easy</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="hard">Hard</SelectItem>
                <SelectItem value="mixed">Mixed</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-600">Bloom's Taxonomy</Label>
            <Select value={config.bloom_strategy} onValueChange={(v) => update("bloom_strategy", v)}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Auto" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">Auto Detect</SelectItem>
                <SelectItem value="remember">Remember</SelectItem>
                <SelectItem value="understand">Understand</SelectItem>
                <SelectItem value="apply">Apply</SelectItem>
                <SelectItem value="analyze">Analyze</SelectItem>
                <SelectItem value="evaluate">Evaluate</SelectItem>
                <SelectItem value="create">Create</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-600">AI Model</Label>
            <Select value={config.ai_model} onValueChange={(v) => update("ai_model", v)}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select model" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="gpt-4">GPT-4</SelectItem>
                <SelectItem value="gpt-4-turbo">GPT-4 Turbo</SelectItem>
                <SelectItem value="gpt-3.5-turbo">GPT-3.5 Turbo</SelectItem>
                <SelectItem value="claude-3">Claude 3</SelectItem>
                <SelectItem value="gemini-pro">Gemini Pro</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-600">Duplicate Handling</Label>
            <Select value={config.duplicate_handling} onValueChange={(v) => update("duplicate_handling", v)}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Skip" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="skip">Skip Duplicates</SelectItem>
                <SelectItem value="replace">Replace Existing</SelectItem>
                <SelectItem value="keep_both">Keep Both</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-600">Chunk Size (characters)</Label>
            <div className="relative">
              <Input
                type="number"
                value={config.chunk_size}
                onChange={(e) => update("chunk_size", Number(e.target.value))}
                className="h-9 text-sm pr-8"
                min={500}
                max={10000}
              />
              <HelpCircle className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-300" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-600">Maximum Retry</Label>
            <Input
              type="number"
              value={config.maximum_retry}
              onChange={(e) => update("maximum_retry", Number(e.target.value))}
              className="h-9 text-sm"
              min={0}
              max={10}
            />
          </div>
        </div>

        <div className="space-y-3">
          <Label className="text-xs font-medium text-slate-600">Options</Label>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { key: "generate_explanation" as const, label: "Generate Explanation" },
              { key: "generate_missing_options" as const, label: "Generate Missing Options" },
              { key: "generate_tags" as const, label: "Generate Tags" },
              { key: "enable_translation" as const, label: "Enable Translation" },
            ].map(({ key, label }) => (
              <label key={key} className="flex items-center gap-2 cursor-pointer">
                <Switch
                  checked={config[key]}
                  onCheckedChange={(v) => update(key, v)}
                  className="data-[state=checked]:bg-primary"
                />
                <span className="text-xs text-slate-600">{label}</span>
              </label>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}
