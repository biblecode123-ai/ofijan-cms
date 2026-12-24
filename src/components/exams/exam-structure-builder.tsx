"use client";

import React, { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Copy,
  GripVertical,
  Info,
  ListPlus,
  Plus,
  Trash2,
  Eye,
  FileText,
  Table2,
  Image as ImageIcon,
  BookOpen,
  Layers,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { SafeHTML } from "@/components/ui/safe-html";
import { toast } from "sonner";
import {
  ExamStructure,
  HEADING_STYLE_LABELS,
  MediaReference,
  NUMBERING_STYLE_LABELS,
  SHARED_MATERIAL_LABELS,
  StructureQuestion,
  StructureSection,
  computeHeading,
  computeQuestionNumbers,
  createEmptySection,
  questionRangeLabel,
  SharedMaterialType,
  HeadingStyle,
  NumberingStyle,
} from "@/lib/exam-structure";

export interface NewQuestionDraft {
  question_text: string;
  question_type: string;
  points: number;
  options?: Array<{ option_text: string; is_correct: boolean }>;
  answer?: string;
}

export interface ExamStructureBuilderProps {
  value: ExamStructure;
  onChange: (structure: ExamStructure) => void;
  /** Every question that may be placed in a part or section. */
  questions: StructureQuestion[];
  /** Create a new question inside the exam. */
  onCreateQuestion?: (draft: NewQuestionDraft) => Promise<StructureQuestion[]>;
  /** Upload a shared file (diagram/image/chart). */
  onUploadMedia?: (file: File) => Promise<MediaReference>;
  /** Load more questions (question bank by topic). */
  onLoadBankQuestions?: (topicId: number) => Promise<StructureQuestion[]>;
  /** List the topics the teacher can pick questions from. */
  onLoadTopics?: () => Promise<Array<{ id: number; topic_name: string }>>;
  disabled?: boolean;
}

const SECTION_ICONS: Record<SharedMaterialType, React.ReactNode> = {
  none: <Info className="h-4 w-4" />,
  scenario: <BookOpen className="h-4 w-4" />,
  passage: <FileText className="h-4 w-4" />,
  table: <Table2 className="h-4 w-4" />,
  diagram: <ImageIcon className="h-4 w-4" />,
  other: <Layers className="h-4 w-4" />,
};

export function ExamStructureBuilder({
  value,
  onChange,
  questions,
  onCreateQuestion,
  onUploadMedia,
  onLoadBankQuestions,
  onLoadTopics,
  disabled = false,
}: ExamStructureBuilderProps) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [previewOpen, setPreviewOpen] = useState(false);
  const [picker, setPicker] = useState<{ open: boolean; sectionKey: string | null }>({
    open: false,
    sectionKey: null,
  });
  const [removeTarget, setRemoveTarget] = useState<StructureSection | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);

  const numbers = useMemo(() => computeQuestionNumbers(value), [value]);
  const questionById = useMemo(() => {
    const map = new Map<number, StructureQuestion>();
    questions.forEach((question) => map.set(question.id, question));
    return map;
  }, [questions]);

  const usedQuestionIds = useMemo(() => {
    const used = new Set<number>();
    value.sections.forEach((section) =>
      section.question_ids.forEach((id) => used.add(id))
    );
    return used;
  }, [value.sections]);

  const updateSection = (key: string, patch: Partial<StructureSection>) => {
    onChange({
      ...value,
      sections: value.sections.map((section) =>
        section.key === key ? { ...section, ...patch } : section
      ),
    });
  };

  const addSection = () => {
    const section = createEmptySection();
    onChange({ ...value, sections: [...value.sections, section] });
    setExpanded((current) => ({ ...current, [section.key]: true }));
  };

  const moveSection = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= value.sections.length) return;

    const sections = [...value.sections];
    const [moved] = sections.splice(index, 1);
    sections.splice(target, 0, moved);
    onChange({ ...value, sections });
  };

  const duplicateSection = (key: string) => {
    const index = value.sections.findIndex((section) => section.key === key);
    if (index < 0) return;

    const source = value.sections[index];
    const copy: StructureSection = {
      ...source,
      key: createEmptySection().key,
      id: undefined,
      title: `${source.title} (copy)`,
      question_ids: [],
    };

    const sections = [...value.sections];
    sections.splice(index + 1, 0, copy);
    onChange({ ...value, sections });
  };

  const removeSection = (section: StructureSection) => {
    // The questions of a removed section stay in the exam — they become
    // independent questions and are never deleted.
    const remaining = value.sections.filter((item) => item.key !== section.key);
    const independent = [...value.independent_question_ids];

    section.question_ids.forEach((questionId) => {
      if (!independent.includes(questionId)) independent.push(questionId);
    });

    onChange({ ...value, sections: remaining, independent_question_ids: independent });
    setRemoveTarget(null);
  };

  const removeQuestionFromSection = (sectionKey: string, questionId: number) => {
    const section = value.sections.find((item) => item.key === sectionKey);
    if (!section) return;

    // The question stays in the exam — it becomes an independent question.
    const independent = value.independent_question_ids.includes(questionId)
      ? value.independent_question_ids
      : [...value.independent_question_ids, questionId];

    onChange({
      ...value,
      sections: value.sections.map((item) =>
        item.key === sectionKey
          ? { ...item, question_ids: item.question_ids.filter((id) => id !== questionId) }
          : item
      ),
      independent_question_ids: independent,
    });
  };

  const moveQuestion = (sectionKey: string, questionId: number, direction: -1 | 1) => {
    const section = value.sections.find((item) => item.key === sectionKey);
    if (!section) return;

    const ids = [...section.question_ids];
    const index = ids.indexOf(questionId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= ids.length) return;

    ids.splice(index, 1);
    ids.splice(target, 0, questionId);
    updateSection(sectionKey, { question_ids: ids });
  };

  const applyPickedQuestions = (sectionKey: string, picked: number[]) => {
    if (!picked.length) return;

    const target = value.sections.find((section) => section.key === sectionKey);
    if (!target) return;

    const sections = value.sections.map((section) => {
      // A question can live in exactly one part or section: picking it here
      // moves it away from wherever it was.
      const withoutPicked = section.question_ids.filter((id) => !picked.includes(id));
      if (section.key === sectionKey) {
        return {
          ...section,
          question_ids: [...withoutPicked, ...picked.filter((id) => !section.question_ids.includes(id))],
        };
      }
      return { ...section, question_ids: withoutPicked };
    });

    const independent = value.independent_question_ids.filter((id) => !picked.includes(id));

    onChange({ ...value, sections, independent_question_ids: independent });
  };

  const handleUpload = async (sectionKey: string, file: File) => {
    if (!onUploadMedia) {
      toast.error("Uploads are not available for this exam yet.");
      return;
    }

    try {
      setUploading(sectionKey);
      const reference = await onUploadMedia(file);
      const section = value.sections.find((item) => item.key === sectionKey);
      if (!section) return;
      updateSection(sectionKey, {
        media_references: [...(section.media_references || []), reference],
      });
      toast.success("File uploaded");
    } catch (error: any) {
      toast.error(error?.message || "Upload failed");
    } finally {
      setUploading(null);
    }
  };

  const totalQuestions = numbers.size;

  return (
    <div className="space-y-6">
      {/* ── General instructions ─────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">General Examination Instructions</CardTitle>
          <CardDescription>
            These instructions apply to the whole examination. They are shown to
            students before the attempt starts and can be opened again during the
            attempt.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <RichTextEditor
            value={value.instructions}
            onChange={(html) => onChange({ ...value, instructions: html })}
            placeholder="e.g. Answer all questions. Read the instructions at the beginning of each Part or Section."
            ariaLabel="General examination instructions"
            disabled={disabled}
          />
          <div className="flex justify-end">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setPreviewOpen(true)}
            >
              <Eye className="mr-2 h-4 w-4" />
              Preview instructions
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ── Parts / sections ─────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Exam Structure — Parts, Sections and Questions</CardTitle>
          <CardDescription>
            Group the questions of this exam into parts or sections. Every part
            can carry its own instructions and shared material. Questions that
            belong to no part are shown as independent questions.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" onClick={addSection} disabled={disabled}>
              <Plus className="mr-2 h-4 w-4" />
              Add Part / Section
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPreviewOpen(true)}
            >
              <Eye className="mr-2 h-4 w-4" />
              Preview structure
            </Button>
            <Badge variant="secondary" className="ml-auto">
              {value.sections.length} part{value.sections.length === 1 ? "" : "s"} ·{" "}
              {totalQuestions} question{totalQuestions === 1 ? "" : "s"}
            </Badge>
          </div>

          {value.sections.length === 0 ? (
            <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
              This exam has no parts or sections yet. All questions are shown as
              independent questions — that is allowed.
            </div>
          ) : null}

          {value.sections.map((section, index) => {
            const heading = computeHeading(
              section.heading_style,
              section.numbering_style,
              section.title,
              index + 1
            );
            const sectionNumbers = section.question_ids
              .map((id) => numbers.get(id))
              .filter((value): value is number => typeof value === "number");
            const isOpen = expanded[section.key] ?? index === 0;

            return (
              <div key={section.key} className="rounded-lg border bg-card">
                <div className="flex items-center gap-2 border-b px-3 py-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    aria-label={isOpen ? "Collapse section" : "Expand section"}
                    onClick={() =>
                      setExpanded((current) => ({
                        ...current,
                        [section.key]: !isOpen,
                      }))
                    }
                  >
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </Button>
                  <GripVertical className="h-4 w-4 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">
                      {heading || "Untitled part"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {HEADING_STYLE_LABELS[section.heading_style]} ·{" "}
                      {section.question_ids.length} question
                      {section.question_ids.length === 1 ? "" : "s"}
                      {sectionNumbers.length
                        ? ` · ${questionRangeLabel(sectionNumbers)}`
                        : ""}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    aria-label="Move up"
                    disabled={disabled || index === 0}
                    onClick={() => moveSection(index, -1)}
                  >
                    <ChevronUp className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    aria-label="Move down"
                    disabled={disabled || index === value.sections.length - 1}
                    onClick={() => moveSection(index, 1)}
                  >
                    <ChevronDown className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    aria-label="Duplicate section"
                    disabled={disabled}
                    onClick={() => duplicateSection(section.key)}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-4 text-destructive"
                    aria-label="Remove section"
                    disabled={disabled}
                    onClick={() => setRemoveTarget(section)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>

                {isOpen ? (
                  <div className="space-y-4 p-4">
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor={`heading-style-${section.key}`}>
                          Heading style
                        </Label>
                        <Select
                          value={section.heading_style}
                          disabled={disabled}
                          onValueChange={(next) =>
                            updateSection(section.key, {
                              heading_style: next as HeadingStyle,
                            })
                          }
                        >
                          <SelectTrigger id={`heading-style-${section.key}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {(Object.keys(HEADING_STYLE_LABELS) as HeadingStyle[]).map(
                              (style) => (
                                <SelectItem key={style} value={style}>
                                  {HEADING_STYLE_LABELS[style]}
                                </SelectItem>
                              )
                            )}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor={`numbering-style-${section.key}`}>
                          Numbering
                        </Label>
                        <Select
                          value={section.numbering_style}
                          disabled={disabled}
                          onValueChange={(next) =>
                            updateSection(section.key, {
                              numbering_style: next as NumberingStyle,
                            })
                          }
                        >
                          <SelectTrigger id={`numbering-style-${section.key}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {(Object.keys(NUMBERING_STYLE_LABELS) as NumberingStyle[]).map(
                              (style) => (
                                <SelectItem key={style} value={style}>
                                  {NUMBERING_STYLE_LABELS[style]}
                                </SelectItem>
                              )
                            )}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor={`section-title-${section.key}`}>
                        Heading title
                      </Label>
                      <Input
                        id={`section-title-${section.key}`}
                        value={section.title}
                        disabled={disabled}
                        placeholder="e.g. Plant Growth"
                        onChange={(event) =>
                          updateSection(section.key, { title: event.target.value })
                        }
                      />
                      <p className="text-xs text-muted-foreground">
                        Displayed heading:{" "}
                        <span className="font-medium text-foreground">
                          {heading || "—"}
                        </span>
                      </p>
                    </div>

                    <div className="space-y-2">
                      <Label>Section instructions</Label>
                      <RichTextEditor
                        value={section.instructions}
                        onChange={(html) =>
                          updateSection(section.key, { instructions: html })
                        }
                        placeholder="e.g. Read the following scenario and answer Questions 1–5."
                        ariaLabel={`Instructions for ${heading || "section"}`}
                        minHeight={110}
                        disabled={disabled}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor={`material-type-${section.key}`}>
                        Shared material
                      </Label>
                      <Select
                        value={section.shared_material_type}
                        disabled={disabled}
                        onValueChange={(next) =>
                          updateSection(section.key, {
                            shared_material_type: next as SharedMaterialType,
                          })
                        }
                      >
                        <SelectTrigger id={`material-type-${section.key}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {(Object.keys(SHARED_MATERIAL_LABELS) as SharedMaterialType[]).map(
                            (type) => (
                              <SelectItem key={type} value={type}>
                                {SHARED_MATERIAL_LABELS[type]}
                              </SelectItem>
                            )
                          )}
                        </SelectContent>
                      </Select>

                      {section.shared_material_type === "scenario" ? (
                        <RichTextEditor
                          value={section.shared_material_content}
                          onChange={(html) =>
                            updateSection(section.key, {
                              shared_material_content: html,
                            })
                          }
                          placeholder="Write the scenario or case study. Use Insert image URL to add a visual."
                          ariaLabel="Shared scenario"
                          minHeight={150}
                          disabled={disabled}
                        />
                      ) : null}

                      {(section.shared_material_type === "passage" ||
                        section.shared_material_type === "other") && (
                        <RichTextEditor
                          value={section.shared_material_content}
                          onChange={(html) =>
                            updateSection(section.key, {
                              shared_material_content: html,
                            })
                          }
                          placeholder="Write the shared content the students read before answering."
                          ariaLabel="Shared material"
                          minHeight={120}
                          disabled={disabled}
                        />
                      )}

                      {section.shared_material_type === "table" ? (
                        <TableMaterialEditor
                          value={section.shared_material_content}
                          disabled={disabled}
                          onChange={(html) =>
                            updateSection(section.key, {
                              shared_material_content: html,
                            })
                          }
                        />
                      ) : null}

                      {section.shared_material_type === "diagram" ? (
                        <div className="space-y-2">
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
                            className="block w-full text-sm"
                            disabled={disabled}
                            onChange={(event) => {
                              const file = event.target.files?.[0];
                              if (file) handleUpload(section.key, file);
                              event.target.value = "";
                            }}
                          />
                          <p className="text-xs text-muted-foreground">
                            PNG, JPG, WEBP, GIF or PDF, up to 5 MB.
                          </p>
                          {uploading === section.key ? (
                            <p className="text-xs text-muted-foreground">
                              Uploading…
                            </p>
                          ) : null}
                          <div className="flex flex-wrap gap-2">
                            {(section.media_references || []).map((reference, mediaIndex) => (
                              <div
                                key={`${reference.url}-${mediaIndex}`}
                                className="flex items-center gap-2 rounded border px-2 py-1 text-xs"
                              >
                                <ImageIcon className="h-3 w-3" />
                                <span className="max-w-[180px] truncate">
                                  {reference.name || reference.url}
                                </span>
                                <button
                                  type="button"
                                  className="text-destructive"
                                  aria-label="Remove file"
                                  disabled={disabled}
                                  onClick={() =>
                                    updateSection(section.key, {
                                      media_references: (
                                        section.media_references || []
                                      ).filter((_, index) => index !== mediaIndex),
                                    })
                                  }
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </div>

                    {/* Questions of this part/section */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label>Questions</Label>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={disabled}
                          onClick={() =>
                            setPicker({ open: true, sectionKey: section.key })
                          }
                        >
                          <ListPlus className="mr-2 h-4 w-4" />
                          Add questions
                        </Button>
                      </div>

                      {section.question_ids.length === 0 ? (
                        <p className="rounded border border-dashed p-3 text-xs text-muted-foreground">
                          No questions in this part yet.
                        </p>
                      ) : (
                        <ul className="space-y-1">
                          {section.question_ids.map((questionId, questionIndex) => {
                            const question = questionById.get(questionId);
                            const number = numbers.get(questionId);

                            return (
                              <li
                                key={questionId}
                                className="flex items-center gap-2 rounded border px-2 py-1 text-sm"
                              >
                                <span className="w-8 shrink-0 text-xs font-semibold text-muted-foreground">
                                  {number ? `Q${number}` : "—"}
                                </span>
                                <span className="min-w-0 flex-1 truncate">
                                  {question?.question_text ||
                                    `Question #${questionId}`}
                                </span>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6"
                                  aria-label="Move question up"
                                  disabled={disabled || questionIndex === 0}
                                  onClick={() =>
                                    moveQuestion(section.key, questionId, -1)
                                  }
                                >
                                  <ChevronUp className="h-3 w-3" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6"
                                  aria-label="Move question down"
                                  disabled={
                                    disabled ||
                                    questionIndex === section.question_ids.length - 1
                                  }
                                  onClick={() =>
                                    moveQuestion(section.key, questionId, 1)
                                  }
                                >
                                  <ChevronDown className="h-3 w-3" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6 text-destructive"
                                  aria-label="Remove question from part"
                                  disabled={disabled}
                                  onClick={() =>
                                    removeQuestionFromSection(section.key, questionId)
                                  }
                                >
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}

          {/* Independent questions */}
          <div className="rounded-lg border border-dashed p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold">Independent questions</p>
                <p className="text-xs text-muted-foreground">
                  Questions that belong to no part or section. They are shown
                  after the last part.
                </p>
              </div>
              <Badge variant="secondary">
                {value.independent_question_ids.length}
              </Badge>
            </div>

            {value.independent_question_ids.length === 0 ? (
              <p className="mt-3 text-xs text-muted-foreground">
                No independent questions.
              </p>
            ) : (
              <ul className="mt-3 space-y-1">
                {value.independent_question_ids.map((questionId) => {
                  const question = questionById.get(questionId);
                  const number = numbers.get(questionId);

                  return (
                    <li
                      key={questionId}
                      className="flex items-center gap-2 rounded border px-2 py-1 text-sm"
                    >
                      <span className="w-8 shrink-0 text-xs font-semibold text-muted-foreground">
                        {number ? `Q${number}` : "—"}
                      </span>
                      <span className="min-w-0 flex-1 truncate">
                        {question?.question_text || `Question #${questionId}`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </CardContent>
      </Card>

      {/* ── Pick questions dialog ────────────────────────────────────── */}
      <QuestionPickerDialog
        open={picker.open}
        onOpenChange={(open) => setPicker({ open, sectionKey: open ? picker.sectionKey : null })}
        sectionKey={picker.sectionKey}
        questions={questions}
        usedQuestionIds={usedQuestionIds}
        onApply={applyPickedQuestions}
        onCreateQuestion={onCreateQuestion}
        onLoadBankQuestions={onLoadBankQuestions}
        onLoadTopics={onLoadTopics}
      />

      {/* ── Remove section confirmation ──────────────────────────────── */}
      <Dialog
        open={Boolean(removeTarget)}
        onOpenChange={(open) => !open && setRemoveTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove this part?</DialogTitle>
            <DialogDescription>
              {removeTarget?.question_ids.length
                ? `This part holds ${removeTarget.question_ids.length} question(s). They are not deleted — they stay in the exam as independent questions.`
                : "This part will be removed from the exam."}
              {removeTarget?.shared_material_type &&
              removeTarget.shared_material_type !== "none"
                ? " The shared material of this part is removed with it."
                : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRemoveTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => removeTarget && removeSection(removeTarget)}
            >
              Remove part
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Preview ──────────────────────────────────────────────────── */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Exam preview</DialogTitle>
            <DialogDescription>
              This is how the instructions, parts and questions will be shown to
              the students.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 text-sm">
            {value.instructions ? (
              <section className="rounded border p-3">
                <h3 className="mb-2 text-sm font-semibold">
                  General examination instructions
                </h3>
                <SafeHTML html={value.instructions} className="text-sm" />
              </section>
            ) : null}

            {value.sections.map((section, index) => {
              const heading = computeHeading(
                section.heading_style,
                section.numbering_style,
                section.title,
                index + 1
              );
              const sectionNumbers = section.question_ids
                .map((id) => numbers.get(id))
                .filter((value): value is number => typeof value === "number");

              return (
                <section key={section.key} className="rounded border p-3">
                  <h3 className="font-semibold">{heading || "Untitled part"}</h3>
                  {sectionNumbers.length ? (
                    <p className="text-xs text-muted-foreground">
                      {questionRangeLabel(sectionNumbers)}
                    </p>
                  ) : null}

                  {section.instructions ? (
                    <SafeHTML html={section.instructions} className="mt-2 text-sm" />
                  ) : null}

                  {section.shared_material_type !== "none" &&
                  section.shared_material_content ? (
                    <div className="mt-2 rounded bg-muted/50 p-2">
                      <p className="mb-1 text-xs font-medium text-muted-foreground">
                        {SECTION_ICONS[section.shared_material_type]}{" "}
                        {SHARED_MATERIAL_LABELS[section.shared_material_type]}
                      </p>
                      {section.shared_material_type === "table" ? (
                        <SafeHTML
                          html={section.shared_material_content}
                          className="text-sm"
                        />
                      ) : (
                        <SafeHTML
                          html={section.shared_material_content}
                          className="text-sm whitespace-pre-wrap"
                        />
                      )}
                    </div>
                  ) : null}

                  <ol className="mt-2 list-decimal space-y-1 pl-5">
                    {section.question_ids.map((questionId) => {
                      const question = questionById.get(questionId);
                      const number = numbers.get(questionId);
                      return (
                        <li key={questionId} value={number}>
                          {question?.question_text ||
                            `Question #${questionId}`}
                        </li>
                      );
                    })}
                  </ol>
                </section>
              );
            })}

            {value.independent_question_ids.length ? (
              <section className="rounded border p-3">
                <h3 className="font-semibold">Independent questions</h3>
                <ol className="mt-2 list-decimal space-y-1 pl-5">
                  {value.independent_question_ids.map((questionId) => {
                    const question = questionById.get(questionId);
                    const number = numbers.get(questionId);
                    return (
                      <li key={questionId} value={number}>
                        {question?.question_text || `Question #${questionId}`}
                      </li>
                    );
                  })}
                </ol>
              </section>
            ) : null}
          </div>

          <DialogFooter>
            <Button type="button" onClick={() => setPreviewOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ── Question picker ─────────────────────────────────────────────── */

interface QuestionPickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sectionKey: string | null;
  questions: StructureQuestion[];
  usedQuestionIds: Set<number>;
  onApply: (sectionKey: string, picked: number[]) => void;
  onCreateQuestion?: (draft: NewQuestionDraft) => Promise<StructureQuestion[]>;
  onLoadBankQuestions?: (topicId: number) => Promise<StructureQuestion[]>;
  onLoadTopics?: () => Promise<Array<{ id: number; topic_name: string }>>;
}

function QuestionPickerDialog({
  open,
  onOpenChange,
  sectionKey,
  questions,
  usedQuestionIds,
  onApply,
  onCreateQuestion,
  onLoadBankQuestions,
  onLoadTopics,
}: QuestionPickerDialogProps) {
  const [selected, setSelected] = useState<number[]>([]);
  const [bankQuestions, setBankQuestions] = useState<StructureQuestion[]>([]);
  const [topics, setTopics] = useState<Array<{ id: number; topic_name: string }>>([]);
  const [topicId, setTopicId] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  const toggle = (id: number) => {
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  };

  const loadTopics = async () => {
    if (!onLoadTopics) return;
    setLoading(true);
    try {
      setTopics(await onLoadTopics());
    } catch (error: any) {
      toast.error(error?.message || "Could not load topics");
    } finally {
      setLoading(false);
    }
  };

  const loadBank = async () => {
    if (!onLoadBankQuestions || !topicId) return;
    setLoading(true);
    try {
      setBankQuestions(await onLoadBankQuestions(Number(topicId)));
    } catch (error: any) {
      toast.error(error?.message || "Could not load questions");
    } finally {
      setLoading(false);
    }
  };

  const merged = [...questions, ...bankQuestions];
  const unique = merged.filter(
    (question, index) => merged.findIndex((item) => item.id === question.id) === index
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setSelected([]);
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add questions to this part</DialogTitle>
          <DialogDescription>
            Tick the questions that belong to this part. A question that is
            already used in another part is moved here.
          </DialogDescription>
        </DialogHeader>

        {onLoadTopics ? (
          <div className="flex items-end gap-2">
            <div className="flex-1 space-y-1">
              <Label>Question bank</Label>
              <Select value={topicId} onValueChange={setTopicId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a topic" />
                </SelectTrigger>
                <SelectContent>
                  {topics.map((topic) => (
                    <SelectItem key={topic.id} value={String(topic.id)}>
                      {topic.topic_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => (topicId ? loadBank() : loadTopics())}
              disabled={loading}
            >
              {topicId ? "Load" : "List topics"}
            </Button>
          </div>
        ) : null}

        {unique.length === 0 ? (
          <p className="rounded border border-dashed p-4 text-sm text-muted-foreground">
            No questions available yet. Create the exam first, then add
            questions — or create a new question below.
          </p>
        ) : (
          <ul className="space-y-1">
            {unique.map((question) => (
              <li
                key={question.id}
                className="flex items-start gap-2 rounded border px-2 py-2 text-sm"
              >
                <Checkbox
                  className="mt-1"
                  checked={selected.includes(question.id)}
                  onCheckedChange={() => toggle(question.id)}
                  aria-label={`Select question ${question.id}`}
                />
                <div className="min-w-0 flex-1">
                  <p className="break-words">{question.question_text}</p>
                  <p className="text-xs text-muted-foreground">
                    {question.question_type}
                    {question.topic ? ` · ${question.topic.topic_name}` : ""}
                    {usedQuestionIds.has(question.id)
                      ? " · already used in this exam"
                      : ""}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}

        {onCreateQuestion ? (
          <NewQuestionForm
            busy={creating}
            onCreate={async (draft) => {
              setCreating(true);
              try {
                const created = await onCreateQuestion(draft);
                created.forEach((question) => {
                  if (!selected.includes(question.id)) {
                    setSelected((current) => [...current, question.id]);
                  }
                });
                toast.success("Question created");
              } catch (error: any) {
                toast.error(error?.message || "Could not create the question");
              } finally {
                setCreating(false);
              }
            }}
          />
        ) : null}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={!selected.length || !sectionKey}
            onClick={() => {
              if (sectionKey) onApply(sectionKey, selected);
              setSelected([]);
              onOpenChange(false);
            }}
          >
            Add {selected.length || ""} question{selected.length === 1 ? "" : "s"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── New question form ───────────────────────────────────────────── */

function NewQuestionForm({
  onCreate,
  busy,
}: {
  onCreate: (draft: NewQuestionDraft) => Promise<void>;
  busy: boolean;
}) {
  const [questionText, setQuestionText] = useState("");
  const [questionType, setQuestionType] = useState("multiple_choice");
  const [points, setPoints] = useState(1);
  const [options, setOptions] = useState([
    { option_text: "", is_correct: true },
    { option_text: "", is_correct: false },
    { option_text: "", is_correct: false },
    { option_text: "", is_correct: false },
  ]);

  const isChoice = questionType === "multiple_choice" || questionType === "true_false";

  const submit = async () => {
    if (!questionText.trim()) {
      toast.error("The question text is required");
      return;
    }

    const draft: NewQuestionDraft = {
      question_text: questionText.trim(),
      question_type: questionType,
      points,
    };

    if (isChoice) {
      const cleaned = options
        .filter((option) => option.option_text.trim())
        .map((option) => ({
          option_text: option.option_text.trim(),
          is_correct: option.is_correct,
        }));

      if (cleaned.length < 2) {
        toast.error("Add at least two answer options");
        return;
      }

      if (!cleaned.some((option) => option.is_correct)) {
        toast.error("Mark the correct answer");
        return;
      }

      draft.options = cleaned;
    }

    await onCreate(draft);
    setQuestionText("");
  };

  return (
    <div className="space-y-2 rounded border bg-muted/30 p-3">
      <p className="text-sm font-semibold">Create a new question</p>
      <Textarea
        value={questionText}
        rows={3}
        placeholder="Question text"
        onChange={(event) => setQuestionText(event.target.value)}
      />
      <div className="grid gap-2 sm:grid-cols-2">
        <Select value={questionType} onValueChange={setQuestionType}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="multiple_choice">Multiple choice</SelectItem>
            <SelectItem value="true_false">True / false</SelectItem>
            <SelectItem value="essay">Essay</SelectItem>
            <SelectItem value="blank">Fill in the blank</SelectItem>
          </SelectContent>
        </Select>
        <Input
          type="number"
          min={1}
          value={points}
          aria-label="Marks"
          onChange={(event) => setPoints(Number(event.target.value) || 1)}
        />
      </div>

      {isChoice ? (
        <div className="space-y-1">
          {options.map((option, index) => (
            <div key={index} className="flex items-center gap-2">
              <input
                type="radio"
                name={`new-option-correct-${index}`}
                checked={option.is_correct}
                aria-label={`Option ${index + 1} is correct`}
                onChange={() =>
                  setOptions((current) =>
                    current.map((item, itemIndex) => ({
                      ...item,
                      is_correct: itemIndex === index,
                    }))
                  )
                }
              />
              <Input
                value={option.option_text}
                placeholder={`Option ${index + 1}`}
                onChange={(event) =>
                  setOptions((current) =>
                    current.map((item, itemIndex) =>
                      itemIndex === index
                        ? { ...item, option_text: event.target.value }
                        : item
                    )
                  )
                }
              />
            </div>
          ))}
        </div>
      ) : null}

      <Button type="button" size="sm" onClick={submit} disabled={busy}>
        <Plus className="mr-2 h-4 w-4" />
        Create question
      </Button>
    </div>
  );
}

/* ── Table material editor ───────────────────────────────────────── */

function TableMaterialEditor({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (html: string) => void;
  disabled?: boolean;
}) {
  const grid = useMemo(() => parseTable(value), [value]);

  const update = (rows: string[][]) => {
    onChange(serializeTable(rows));
  };

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <tbody>
            {grid.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((cell, cellIndex) => (
                  <td key={cellIndex} className="border p-1">
                    <input
                      className="w-full bg-transparent text-sm outline-none"
                      value={cell}
                      disabled={disabled}
                      aria-label={`Row ${rowIndex + 1} column ${cellIndex + 1}`}
                      onChange={(event) => {
                        const next = grid.map((existingRow) => [...existingRow]);
                        next[rowIndex][cellIndex] = event.target.value;
                        update(next);
                      }}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={disabled}
          onClick={() => update([...grid, grid[0]?.map(() => "") || [""] ])}
        >
          <Plus className="mr-1 h-3 w-3" />
          Row
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={disabled || !grid.length}
          onClick={() => update(grid.map((row) => [...row, ""]))}
        >
          <Plus className="mr-1 h-3 w-3" />
          Column
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={disabled || grid.length <= 1}
          onClick={() => update(grid.slice(0, -1))}
        >
          <Trash2 className="mr-1 h-3 w-3" />
          Row
        </Button>
      </div>
    </div>
  );
}

function parseTable(html: string): string[][] {
  if (!html) return [["", ""], ["", ""]];

  const rows: string[][] = [];
  const rowMatches = html.match(/<tr[\s\S]*?<\/tr>/gi) || [];

  rowMatches.forEach((rowHtml) => {
    const cells = rowHtml.match(/<t[hd][\s\S]*?<\/t[hd]>/gi) || [];
    rows.push(
      cells.map((cell) =>
        cell
          .replace(/<[^>]+>/g, "")
          .replace(/&nbsp;/g, " ")
          .replace(/&amp;/g, "&")
          .trim()
      )
    );
  });

  return rows.length ? rows : [["", ""], ["", ""]];
}

function serializeTable(rows: string[][]): string {
  if (!rows.length) return "";

  return `<table><tbody>${rows
    .map(
      (row) =>
        `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`
    )
    .join("")}</tbody></table>`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function stripHtml(html: string): string {
  return (html || "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .trim();
}

export default ExamStructureBuilder;
