"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { Settings2, HelpCircle, Loader2 } from "lucide-react";
import { departmentApi, courseApi, chapterApi, topicApi, subtopicApi } from "@/lib/api";
import type { ImportConfig } from "./types";

interface ImportConfigPanelProps {
  config: ImportConfig;
  onChange: (config: ImportConfig) => void;
  onStart: () => void;
  disabled?: boolean;
}

const QUESTION_TYPES = [
  { value: "multiple_choice", label: "Multiple Choice" },
  { value: "true_false", label: "True / False" },
  { value: "essay", label: "Essay" },
  { value: "blank", label: "Fill in the Blank" },
  { value: "matching", label: "Matching" },
];

const LANGUAGES = [
  { value: "english", label: "English" },
  { value: "amharic", label: "Amharic" },
  { value: "afaan_oromo", label: "Afaan Oromo" },
  { value: "tigrigna", label: "Tigrigna" },
];

const AI_MODELS = [
  { value: "gpt-4", label: "GPT-4" },
  { value: "gpt-4-turbo", label: "GPT-4 Turbo" },
  { value: "gpt-3.5-turbo", label: "GPT-3.5 Turbo" },
  { value: "claude-3", label: "Claude 3" },
  { value: "gemini-pro", label: "Gemini Pro" },
];

const normalize = (response: any): any[] =>
  Array.isArray(response) ? response : (response as any)?.data || [];

// The API returns the primary key under different field names depending on
// the entity (departments use `id`, but courses/chapters/topics/subtopics may
// use `course_id`/`chapter_id`/`topic_id`/`sub_topic_id`). Resolving the id
// generically prevents every option from collapsing to value="undefined",
// which is what made the selects appear impossible to select.
const resolveId = (opt: any): string => {
  const raw = opt?.id ?? opt?.department_id ?? opt?.course_id ?? opt?.chapter_id ?? opt?.topic_id ?? opt?.sub_topic_id ?? opt?.value;
  return raw === undefined || raw === null ? "" : String(raw);
};

const resolveLabel = (opt: any): string =>
  opt?.name || opt?.topic_name || opt?.title || opt?.label || (resolveId(opt) ? `#${resolveId(opt)}` : "Untitled");

export function ImportConfigPanel({ config, onChange, disabled }: ImportConfigPanelProps) {
  const update = (key: keyof ImportConfig, value: any) => {
    onChange({ ...config, [key]: value });
  };

  const [departments, setDepartments] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [chapters, setChapters] = useState<any[]>([]);
  const [topics, setTopics] = useState<any[]>([]);
  const [subtopics, setSubtopics] = useState<any[]>([]);

  const [loadingDept, setLoadingDept] = useState(false);
  const [loadingCourse, setLoadingCourse] = useState(false);
  const [loadingChapter, setLoadingChapter] = useState(false);
  const [loadingTopic, setLoadingTopic] = useState(false);
  const [loadingSubtopic, setLoadingSubtopic] = useState(false);

  const loadDepartments = useCallback(async () => {
    try {
      setLoadingDept(true);
      const response = await departmentApi.getAllSimple();
      console.log("[AI Import] Departments API response:", response);
      const normalized = normalize(response);
      console.log("[AI Import] Normalized departments:", normalized);
      console.log("[AI Import] Department IDs:", normalized.map((d: any) => resolveId(d)));
      setDepartments(normalized);
    } catch (error) {
      console.error("[AI Import] Failed to load departments:", error);
      setDepartments([]);
    } finally {
      setLoadingDept(false);
    }
  }, []);

  useEffect(() => { loadDepartments(); }, [loadDepartments]);

  const handleDepartmentChange = async (val: string) => {
    console.log("[AI Import] Department changed to:", val);
    update("department", val);
    update("course", "");
    update("chapter", "");
    update("topic", "");
    update("subtopic", "");
    setCourses([]);
    setChapters([]);
    setTopics([]);
    setSubtopics([]);
    if (!val) return;
    try {
      setLoadingCourse(true);
      const response = await courseApi.getAll({ department_id: Number(val), per_page: 500 });
      console.log("[AI Import] Courses API response:", response);
      const normalized = normalize(response);
      console.log("[AI Import] Normalized courses:", normalized);
      console.log("[AI Import] Course IDs:", normalized.map((c: any) => resolveId(c)));
      setCourses(normalized);
    } catch (error) {
      console.error("[AI Import] Failed to load courses:", error);
      setCourses([]);
    } finally {
      setLoadingCourse(false);
    }
  };

  const handleCourseChange = async (val: string) => {
    console.log("[AI Import] Course changed to:", val);
    update("course", val);
    update("chapter", "");
    update("topic", "");
    update("subtopic", "");
    setChapters([]);
    setTopics([]);
    setSubtopics([]);
    if (!val) return;
    try {
      setLoadingChapter(true);
      const response = await chapterApi.getByCourse(Number(val));
      console.log("[AI Import] Chapters API response:", response);
      const normalized = normalize(response);
      console.log("[AI Import] Normalized chapters:", normalized);
      console.log("[AI Import] Chapter IDs:", normalized.map((c: any) => resolveId(c)));
      setChapters(normalized);
    } catch (error) {
      console.error("[AI Import] Failed to load chapters:", error);
      setChapters([]);
    } finally {
      setLoadingChapter(false);
    }
  };

  const handleChapterChange = async (val: string) => {
    console.log("[AI Import] Chapter changed to:", val);
    update("chapter", val);
    update("topic", "");
    update("subtopic", "");
    setTopics([]);
    setSubtopics([]);
    if (!val) return;
    try {
      setLoadingTopic(true);
      const response = await topicApi.getByChapter(Number(val));
      console.log("[AI Import] Topics API response:", response);
      const normalized = normalize(response);
      console.log("[AI Import] Normalized topics:", normalized);
      console.log("[AI Import] Topic IDs:", normalized.map((t: any) => resolveId(t)));
      setTopics(normalized);
    } catch (error) {
      console.error("[AI Import] Failed to load topics:", error);
      setTopics([]);
    } finally {
      setLoadingTopic(false);
    }
  };

  const handleTopicChange = async (val: string) => {
    console.log("[AI Import] Topic changed to:", val);
    update("topic", val);
    update("subtopic", "");
    setSubtopics([]);
    if (!val) return;
    try {
      setLoadingSubtopic(true);
      const response = await subtopicApi.getByTopic(Number(val));
      console.log("[AI Import] Subtopics API response:", response);
      const normalized = normalize(response);
      console.log("[AI Import] Normalized subtopics:", normalized);
      console.log("[AI Import] Subtopic IDs:", normalized.map((s: any) => resolveId(s)));
      setSubtopics(normalized);
    } catch (error) {
      console.error("[AI Import] Failed to load subtopics:", error);
      setSubtopics([]);
    } finally {
      setLoadingSubtopic(false);
    }
  };

  const renderSelect = (
    label: string,
    value: string,
    placeholder: string,
    options: any[],
    onValueChange: (v: string) => void,
    loading?: boolean,
    disabledSelect?: boolean,
    required?: boolean
  ) => {
    console.log(`[AI Import] renderSelect - ${label}:`, {
      value,
      placeholder,
      optionsCount: options.length,
      loading,
      disabled: disabledSelect,
      options: options.map((o: any) => ({ id: resolveId(o), label: resolveLabel(o) }))
    });
    return (
      <div className="space-y-2">
        <Label className="text-sm font-semibold text-slate-700">
          {label}
          {required && <span className="text-red-500"> *</span>}
        </Label>
        <Select value={value} onValueChange={onValueChange} disabled={disabledSelect}>
          <SelectTrigger className="h-11 bg-white border-slate-200 hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:border-primary transition-all shadow-sm">
            <SelectValue placeholder={loading ? "Loading..." : placeholder} />
          </SelectTrigger>
          <SelectContent>
            {loading ? (
              <div className="flex items-center gap-2 px-3 py-2 text-xs text-slate-400">
                <Loader2 className="h-3 w-3 animate-spin" /> Loading...
              </div>
            ) : options.length === 0 ? (
              <div className="px-3 py-2 text-xs text-slate-400">No options available</div>
            ) : (
              options.map((opt) => {
                const id = resolveId(opt);
                const label = resolveLabel(opt);
                console.log(`[AI Import] Rendering ${label} option:`, { id, label, original: opt });
                return (
                  <SelectItem
                    key={id}
                    value={id}
                    className="cursor-pointer hover:bg-primary/5 focus:bg-primary/10"
                  >
                    {label}
                  </SelectItem>
                );
              })
            )}
          </SelectContent>
        </Select>
      </div>
    );
  };

  return (
    <Card className="border-slate-200 shadow-lg overflow-hidden border-t-4 border-t-primary bg-gradient-to-b from-white to-slate-50/50">
      <div className="p-5 border-b border-slate-100 flex items-center gap-2 bg-gradient-to-r from-slate-50 to-white">
        <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
          <Settings2 className="h-4 w-4 text-primary" />
        </div>
        <h3 className="text-base font-bold text-slate-900">Import Configuration</h3>
      </div>
      <div className="p-5 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {renderSelect(
            "Department",
            config.department,
            "Select department",
            departments,
            handleDepartmentChange,
            loadingDept,
            false,
            true
          )}
          {renderSelect(
            "Course",
            config.course,
            "Select course",
            courses,
            handleCourseChange,
            loadingCourse,
            !config.department,
            true
          )}
          {renderSelect(
            "Chapter",
            config.chapter,
            "Select chapter",
            chapters,
            handleChapterChange,
            loadingChapter,
            !config.course
          )}
          {renderSelect(
            "Topic",
            config.topic,
            "Select topic",
            topics,
            handleTopicChange,
            loadingTopic,
            !config.chapter
          )}
          {renderSelect(
            "Subtopic",
            config.subtopic,
            "Select subtopic",
            subtopics,
            (v) => update("subtopic", v),
            loadingSubtopic,
            !config.topic
          )}
          <div className="space-y-2">
            <Label className="text-sm font-semibold text-slate-700">Question Type</Label>
            <Select value={config.question_type} onValueChange={(v) => update("question_type", v)}>
              <SelectTrigger className="h-11 bg-white border-slate-200 hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:border-primary transition-all shadow-sm text-sm">
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                {QUESTION_TYPES.map((qt) => (
                  <SelectItem 
                    key={qt.value} 
                    value={qt.value}
                    className="cursor-pointer hover:bg-primary/5 focus:bg-primary/10"
                  >
                    {qt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label className="text-sm font-semibold text-slate-700">Language</Label>
            <Select value={config.language} onValueChange={(v) => update("language", v)}>
              <SelectTrigger className="h-11 bg-white border-slate-200 hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:border-primary transition-all shadow-sm text-sm">
                <SelectValue placeholder="Select language" />
              </SelectTrigger>
              <SelectContent>
                {LANGUAGES.map((l) => (
                  <SelectItem 
                    key={l.value} 
                    value={l.value}
                    className="cursor-pointer hover:bg-primary/5 focus:bg-primary/10"
                  >
                    {l.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-3">
          <Label className="text-sm font-semibold text-slate-700">Import Mode</Label>
          <div className="flex rounded-xl border border-slate-200 overflow-hidden shadow-sm">
            <button
              type="button"
              onClick={() => update("import_mode", "extract")}
              className={cn(
                "flex-1 px-4 py-3 text-xs font-medium transition-all border-r border-slate-200",
                config.import_mode === "extract"
                  ? "bg-gradient-to-r from-primary to-primary/90 text-white shadow-md"
                  : "bg-white text-slate-600 hover:bg-slate-50"
              )}
            >
              Extract Existing Questions
            </button>
            <button
              type="button"
              onClick={() => update("import_mode", "generate")}
              className={cn(
                "flex-1 px-4 py-3 text-xs font-medium transition-all",
                config.import_mode === "generate"
                  ? "bg-gradient-to-r from-primary to-primary/90 text-white shadow-md"
                  : "bg-white text-slate-600 hover:bg-slate-50"
              )}
            >
              Generate Questions From Content
            </button>
          </div>
          <p className="text-[11px] text-slate-500 bg-slate-50/80 px-3 py-2 rounded-lg">
            {config.import_mode === "extract"
              ? "AI will find and extract existing questions from your document."
              : "AI will read the content and generate new questions based on the material."}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label className="text-sm font-semibold text-slate-700">Difficulty Strategy</Label>
            <Select value={config.difficulty_strategy} onValueChange={(v) => update("difficulty_strategy", v)}>
              <SelectTrigger className="h-11 bg-white border-slate-200 hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:border-primary transition-all shadow-sm text-sm">
                <SelectValue placeholder="Auto" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto" className="cursor-pointer hover:bg-primary/5 focus:bg-primary/10">Auto Detect</SelectItem>
                <SelectItem value="easy" className="cursor-pointer hover:bg-primary/5 focus:bg-primary/10">Easy</SelectItem>
                <SelectItem value="medium" className="cursor-pointer hover:bg-primary/5 focus:bg-primary/10">Medium</SelectItem>
                <SelectItem value="hard" className="cursor-pointer hover:bg-primary/5 focus:bg-primary/10">Hard</SelectItem>
                <SelectItem value="mixed" className="cursor-pointer hover:bg-primary/5 focus:bg-primary/10">Mixed</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-sm font-semibold text-slate-700">Bloom's Taxonomy</Label>
            <Select value={config.bloom_strategy} onValueChange={(v) => update("bloom_strategy", v)}>
              <SelectTrigger className="h-11 bg-white border-slate-200 hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:border-primary transition-all shadow-sm text-sm">
                <SelectValue placeholder="Auto" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto" className="cursor-pointer hover:bg-primary/5 focus:bg-primary/10">Auto Detect</SelectItem>
                <SelectItem value="remember" className="cursor-pointer hover:bg-primary/5 focus:bg-primary/10">Remember</SelectItem>
                <SelectItem value="understand" className="cursor-pointer hover:bg-primary/5 focus:bg-primary/10">Understand</SelectItem>
                <SelectItem value="apply" className="cursor-pointer hover:bg-primary/5 focus:bg-primary/10">Apply</SelectItem>
                <SelectItem value="analyze" className="cursor-pointer hover:bg-primary/5 focus:bg-primary/10">Analyze</SelectItem>
                <SelectItem value="evaluate" className="cursor-pointer hover:bg-primary/5 focus:bg-primary/10">Evaluate</SelectItem>
                <SelectItem value="create" className="cursor-pointer hover:bg-primary/5 focus:bg-primary/10">Create</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-sm font-semibold text-slate-700">AI Model</Label>
            <Select value={config.ai_model} onValueChange={(v) => update("ai_model", v)}>
              <SelectTrigger className="h-11 bg-white border-slate-200 hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:border-primary transition-all shadow-sm text-sm">
                <SelectValue placeholder="Select model" />
              </SelectTrigger>
              <SelectContent>
                {AI_MODELS.map((m) => (
                  <SelectItem 
                    key={m.value} 
                    value={m.value}
                    className="cursor-pointer hover:bg-primary/5 focus:bg-primary/10"
                  >
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-sm font-semibold text-slate-700">Duplicate Handling</Label>
            <Select value={config.duplicate_handling} onValueChange={(v) => update("duplicate_handling", v)}>
              <SelectTrigger className="h-11 bg-white border-slate-200 hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:border-primary transition-all shadow-sm text-sm">
                <SelectValue placeholder="Skip" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="skip" className="cursor-pointer hover:bg-primary/5 focus:bg-primary/10">Skip Duplicates</SelectItem>
                <SelectItem value="replace" className="cursor-pointer hover:bg-primary/5 focus:bg-primary/10">Replace Existing</SelectItem>
                <SelectItem value="keep_both" className="cursor-pointer hover:bg-primary/5 focus:bg-primary/10">Keep Both</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label className="text-sm font-semibold text-slate-700">Chunk Size (characters)</Label>
            <div className="relative">
              <Input
                type="number"
                value={config.chunk_size}
                onChange={(e) => update("chunk_size", Number(e.target.value))}
                className="h-11 bg-white border-slate-200 hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:border-primary transition-all shadow-sm text-sm pr-8"
                min={500}
                max={10000}
              />
              <HelpCircle className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-sm font-semibold text-slate-700">Maximum Retry</Label>
            <Input
              type="number"
              value={config.maximum_retry}
              onChange={(e) => update("maximum_retry", Number(e.target.value))}
              className="h-11 bg-white border-slate-200 hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:border-primary transition-all shadow-sm text-sm"
              min={0}
              max={10}
            />
          </div>
        </div>

        <div className="space-y-3">
          <Label className="text-sm font-semibold text-slate-700">Options</Label>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { key: "generate_explanation" as const, label: "Generate Explanation" },
              { key: "generate_missing_options" as const, label: "Generate Missing Options" },
              { key: "generate_tags" as const, label: "Generate Tags" },
              { key: "enable_translation" as const, label: "Enable Translation" },
            ].map(({ key, label }) => (
              <label 
                key={key} 
                className="flex items-center gap-2 cursor-pointer p-2 rounded-lg hover:bg-slate-50 transition-colors"
              >
                <Switch
                  checked={config[key]}
                  onCheckedChange={(v) => update(key, v)}
                  className="data-[state=checked]:bg-primary"
                />
                <span className="text-xs text-slate-600 font-medium">{label}</span>
              </label>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}
