"use client";

import React, { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Check, Plus, Trash2, GripVertical } from "lucide-react";
import type { ExtractedQuestion } from "./types";

interface QuestionEditorProps {
  question: ExtractedQuestion;
  onChange: (question: ExtractedQuestion) => void;
  onClose?: () => void;
}

export function QuestionEditor({ question, onChange, onClose }: QuestionEditorProps) {
  const update = (key: keyof ExtractedQuestion, value: any) => {
    onChange({ ...question, [key]: value });
  };

  const updateOption = (index: number, field: "label" | "text" | "is_correct", value: any) => {
    const opts = [...question.options];
    opts[index] = { ...opts[index], [field]: value };
    if (field === "is_correct" && value === true) {
      opts.forEach((o, i) => {
        if (i !== index) o.is_correct = false;
      });
    }
    onChange({ ...question, options: opts, correct_answer: opts.find((o) => o.is_correct)?.label || "" });
  };

  const addOption = () => {
    const label = String.fromCharCode(65 + question.options.length);
    onChange({
      ...question,
      options: [...question.options, { label, text: "", is_correct: false }],
    });
  };

  const removeOption = (index: number) => {
    if (question.options.length <= 2) return;
    onChange({
      ...question,
      options: question.options.filter((_, i) => i !== index),
    });
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <Label className="text-xs font-medium text-slate-600">Question</Label>
        <Textarea
          value={question.question_text}
          onChange={(e) => update("question_text", e.target.value)}
          className="min-h-[80px] text-sm resize-y"
          placeholder="Enter question text..."
        />
      </div>

      <div className="space-y-2">
        <Label className="text-xs font-medium text-slate-600">Options</Label>
        {question.options.map((opt, i) => (
          <div key={i} className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => updateOption(i, "is_correct", !opt.is_correct)}
              className={cn(
                "h-7 w-7 rounded-lg flex items-center justify-center text-xs font-bold transition-all shrink-0",
                opt.is_correct
                  ? "bg-emerald-100 text-emerald-700 ring-1 ring-emerald-300"
                  : "bg-slate-100 text-slate-500 hover:bg-slate-200"
              )}
            >
              {opt.is_correct ? <Check className="h-3.5 w-3.5" /> : opt.label}
            </button>
            <Input
              value={opt.text}
              onChange={(e) => updateOption(i, "text", e.target.value)}
              className="h-8 text-sm flex-1"
              placeholder={`Option ${opt.label}...`}
            />
            {question.options.length > 2 && (
              <button
                type="button"
                onClick={() => removeOption(i)}
                className="h-7 w-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ))}
        <button
          type="button"
          onClick={addOption}
          className="flex items-center gap-1.5 text-xs text-primary font-medium hover:text-primary/80 transition-colors pt-1"
        >
          <Plus className="h-3.5 w-3.5" /> Add Option
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-slate-600">Difficulty</Label>
          <Select value={question.difficulty} onValueChange={(v) => update("difficulty", v)}>
            <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="easy">Easy</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="hard">Hard</SelectItem>
              <SelectItem value="expert">Expert</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-slate-600">Bloom's Level</Label>
          <Select value={question.bloom} onValueChange={(v) => update("bloom", v)}>
            <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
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
          <Label className="text-xs font-medium text-slate-600">Marks</Label>
          <Input
            type="number"
            value={question.marks}
            onChange={(e) => update("marks", Number(e.target.value))}
            className="h-9 text-sm"
            min={0}
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-slate-600">Est. Time (s)</Label>
          <Input
            type="number"
            value={question.estimated_time}
            onChange={(e) => update("estimated_time", Number(e.target.value))}
            className="h-9 text-sm"
            min={0}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs font-medium text-slate-600">Explanation</Label>
        <Textarea
          value={question.explanation}
          onChange={(e) => update("explanation", e.target.value)}
          className="min-h-[60px] text-sm resize-y"
          placeholder="Enter explanation..."
        />
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs font-medium text-slate-600">Tags (comma separated)</Label>
        <Input
          value={question.tags.join(", ")}
          onChange={(e) => update("tags", e.target.value.split(",").map((t) => t.trim()).filter(Boolean))}
          className="h-9 text-sm"
          placeholder="tag1, tag2, tag3"
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-slate-600">Language</Label>
          <Select value={question.language} onValueChange={(v) => update("language", v)}>
            <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="english">English</SelectItem>
              <SelectItem value="amharic">Amharic</SelectItem>
              <SelectItem value="afaan_oromo">Afaan Oromo</SelectItem>
              <SelectItem value="tigrigna">Tigrigna</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-slate-600">Question Type</Label>
          <Select value={question.question_type} onValueChange={(v) => update("question_type", v)}>
            <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="multiple_choice">Multiple Choice</SelectItem>
              <SelectItem value="true_false">True / False</SelectItem>
              <SelectItem value="short_answer">Short Answer</SelectItem>
              <SelectItem value="essay">Essay</SelectItem>
              <SelectItem value="matching">Matching</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}
