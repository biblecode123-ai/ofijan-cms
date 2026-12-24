/**
 * Saving a question draft. Kept apart from the screen so the rules can be
 * tested: which endpoint each role uses, creating a new passage first, and
 * filling in the fields the teacher endpoint ignores.
 */

import {
  answersEqual,
  buildQuestionPayloads,
  extractSavedId,
  type QuestionDraft,
  type QuestionPayload,
} from "./model";
import type { EditorRole } from "./navigation";

export interface SaveApis {
  createQuestion: (payload: QuestionPayload) => Promise<unknown>;
  updateQuestion: (id: number, payload: QuestionPayload) => Promise<unknown>;
  teacherAddQuestions: (examId: number, body: { questions: QuestionPayload[] }) => Promise<unknown>;
  createPassage: (data: { title?: string; content: string }) => Promise<unknown>;
  deletePassage?: (id: number) => Promise<unknown>;
}

export interface SaveRequest {
  draft: QuestionDraft;
  /** The draft as it was loaded, in edit mode. */
  original: QuestionDraft | null;
  role: EditorRole;
  examId: number;
  questionId: number | null;
  userId?: number | string | null;
  courseId?: number | null;
  chapterId?: number | null;
  topicId?: number | null;
  /** The saved image path when the question was loaded. */
  originalImage?: string | null;
}

export interface SaveResult {
  /** Ids of the questions created or updated, in order. */
  ids: number[];
  passageId: number | null;
  /** Set when a new passage was created during this save. */
  createdPassageId: number | null;
}

/** Thrown when some questions of a multi-question save went through and others didn't. */
export class PartialSaveError extends Error {
  savedIds: number[];
  /**
   * "items": only the first savedIds.length questions were saved; the rest
   * still need saving. "extras": every question was saved, but the image or
   * tags set after it were not.
   */
  kind: "items" | "extras";
  constructor(message: string, savedIds: number[], kind: "items" | "extras") {
    super(message);
    this.name = "PartialSaveError";
    this.savedIds = savedIds;
    this.kind = kind;
  }
}

/** Fields the teacher endpoint drops, which are then set with a normal update. */
const TEACHER_FOLLOW_UP_FIELDS = ["question_image", "images_data", "images_keep", "replace_images", "visualization_type", "visualization_data", "bloom_level", "difficulty", "course_id", "chapter_id", "matching_pairs"];

function idsFromResponse(response: unknown): number[] {
  const r: any = response;
  const list = Array.isArray(r) ? r : Array.isArray(r?.questions) ? r.questions : Array.isArray(r?.data) ? r.data : null;
  if (list) {
    return list.map((q: any) => Number(q?.id)).filter((n: number) => Number.isFinite(n) && n > 0);
  }
  const one = extractSavedId(r);
  return one ? [one] : [];
}

export async function saveQuestionDraft(req: SaveRequest, apis: SaveApis): Promise<SaveResult> {
  const { draft } = req;
  const isEdit = !!req.questionId;

  // 1. The passage, created first when it is new.
  let passageId: number | null = null;
  let createdPassageId: number | null = null;
  if (draft.passageMode === "existing") {
    passageId = draft.passageId;
  } else if (draft.passageMode === "new") {
    const created = await apis.createPassage({
      title: draft.newPassageTitle.trim() || undefined,
      content: draft.newPassageContent.trim(),
    });
    passageId = extractSavedId(created);
    if (!passageId) throw new Error("The passage was not saved, so the question wasn't saved either. Please try again.");
    createdPassageId = passageId;
  }

  const payloads = buildQuestionPayloads(draft, {
    examId: req.examId,
    userId: req.userId,
    passageId,
    courseId: req.courseId,
    chapterId: req.chapterId,
    topicId: req.topicId,
    originalImage: req.originalImage,
    isEdit,
  });

  // 2. Edit: one update. Unchanged answers are left out so option ids survive.
  if (isEdit && req.questionId) {
    const payload = { ...payloads[0] };
    if (req.original && answersEqual(draft, req.original)) {
      delete payload.options;
      delete payload.matching_pairs;
    }
    try {
      await apis.updateQuestion(req.questionId, payload);
    } catch (error) {
      if (createdPassageId && apis.deletePassage) {
        try { await apis.deletePassage(createdPassageId); } catch { /* retain original save error */ }
      }
      throw error;
    }
    return { ids: [req.questionId], passageId, createdPassageId };
  }

  // 3. Create as a teacher: the exam endpoint, then the fields it ignores.
  if (req.role === "teacher") {
    let response: unknown;
    try {
      response = await apis.teacherAddQuestions(req.examId, { questions: payloads });
    } catch (error) {
      if (createdPassageId && apis.deletePassage) {
        try { await apis.deletePassage(createdPassageId); } catch { /* retain original save error */ }
      }
      throw error;
    }
    const ids = idsFromResponse(response);
    if (ids.length === 0) {
      if (createdPassageId && apis.deletePassage) {
        try { await apis.deletePassage(createdPassageId); } catch { /* retain original save error */ }
      }
      throw new Error("The server didn't confirm the question was saved. Check the exam's question list before trying again.");
    }
    const failed: number[] = [];
    for (let i = 0; i < ids.length; i++) {
      const source = payloads[i] || payloads[0];
      const extra: QuestionPayload = {};
      for (const field of TEACHER_FOLLOW_UP_FIELDS) {
        if (source[field] !== undefined && source[field] !== null) extra[field] = source[field];
      }
      if (Object.keys(extra).length === 0) continue;
      try {
        await apis.updateQuestion(ids[i], extra);
      } catch {
        failed.push(ids[i]);
      }
    }
    if (failed.length > 0) {
      throw new PartialSaveError(
        "The question was saved, but its image or tags weren't. Open it from the exam's question list to add them again.",
        ids,
        "extras",
      );
    }
    return { ids, passageId, createdPassageId };
  }

  // 4. Create as admin or encoder: one call per question.
  const ids: number[] = [];
  for (let i = 0; i < payloads.length; i++) {
    try {
      const response = await apis.createQuestion(payloads[i]);
      const id = extractSavedId(response);
      if (!id) throw new Error("The server didn't confirm the question was saved.");
      ids.push(id);
    } catch (err: any) {
      if (ids.length === 0) {
        if (createdPassageId && apis.deletePassage) {
          try { await apis.deletePassage(createdPassageId); } catch { /* retain original save error */ }
        }
        throw err;
      }
      throw new PartialSaveError(
        `${ids.length} of ${payloads.length} matching items were saved. Item ${i + 1} failed: ${err?.message || "unknown error"}`,
        ids,
        "items",
      );
    }
  }
  return { ids, passageId, createdPassageId };
}

/** A readable message for a failed save, including Laravel's field errors. */
export function saveErrorMessage(error: any, isEdit: boolean): string {
  if (error instanceof PartialSaveError) return error.message;
  if (error?.errors && typeof error.errors === "object") {
    const messages = Object.values(error.errors).flat().filter(Boolean).join(" ");
    if (messages) return `The server rejected the question: ${messages}`.slice(0, 300);
  }
  if (error?.status === 403) return "You don't have permission to save questions to this exam.";
  if (error?.status === 404) return isEdit ? "This question no longer exists." : "This exam wasn't found.";
  if (error?.status === 413) return "The image is too large. Try a smaller one.";
  if (error?.status >= 500) return "The server had a problem saving the question. Please try again.";
  const msg = typeof error?.message === "string" ? error.message : "";
  return (msg || (isEdit ? "The question wasn't updated." : "The question wasn't saved.")).replace(/[a-f0-9]{40,}/gi, "[data]").slice(0, 300);
}
