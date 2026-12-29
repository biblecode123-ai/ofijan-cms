"use client";

import { useEffect } from "react";
import { examApi, instructionApi, type Instruction } from "@/lib/api";
import {
  buildExamInstructionsHtml,
  dedupeInstructions,
  deriveExamInstructionMeta,
} from "@/lib/instruction-text";

const CLEANUP_KEY = "ofijan_exam_instruction_cleanup_v3";
const EXAM_CONTEXT_TYPE = "App\\Models\\Exam";

async function cleanRows(
  rows: Instruction[],
): Promise<{ changed: boolean; remaining: number; failed: boolean }> {
  if (!Array.isArray(rows) || rows.length === 0) {
    return { changed: false, remaining: 0, failed: false };
  }

  const sorted = [...rows].sort(
    (a, b) => (a.order_index ?? 0) - (b.order_index ?? 0) || a.id - b.id,
  );
  const result = dedupeInstructions(sorted);
  let changed = false;
  let failed = false;

  for (const item of result.changed) {
    if (!item.id) continue;
    try {
      await instructionApi.update(item.id, { content: item.content });
      changed = true;
    } catch {
      // Keep the old row. The next run will try again.
      failed = true;
    }
  }

  for (const item of result.duplicates) {
    if (!item.id) continue;
    try {
      await instructionApi.delete(item.id);
      changed = true;
    } catch {
      // Keep the extra row. The next run will try again.
      failed = true;
    }
  }

  return { changed, remaining: result.items.length, failed };
}

async function addMissingExamInstructions(exam: any): Promise<boolean> {
  const examId = Number(exam?.id);
  if (!Number.isFinite(examId) || examId <= 0) return false;

  const [details, questionsPayload] = await Promise.all([
    examApi.getById(examId).catch(() => exam),
    examApi.getQuestions(examId).catch(() => null),
  ]);

  const detailsData: any = details || exam || {};
  const payload: any = questionsPayload || {};
  const questions = Array.isArray(payload.questions) ? payload.questions : [];

  const category = detailsData.category || payload.category || exam?.category;
  const subject =
    detailsData.course?.name ||
    category?.category_name ||
    category?.name ||
    null;

  const meta = deriveExamInstructionMeta(
    {
      questionCount:
        Number(exam?.questions_count) ||
        Number(exam?.total_questions) ||
        Number(detailsData.questions_count) ||
        Number(detailsData.total_questions) ||
        null,
      subject,
      totalTimeMinutes:
        Number(detailsData.total_time) ||
        Number(payload.total_time) ||
        Number(exam?.total_time) ||
        null,
    },
    questions,
  );

  const content = buildExamInstructionsHtml(meta);
  if (!content) return false;

  await instructionApi.create({
    content,
    type: "exam",
    context_type: EXAM_CONTEXT_TYPE,
    context_id: examId,
    order_index: 0,
    is_active: true,
  });
  return true;
}

async function runWithLimit<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  let nextIndex = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (nextIndex < items.length) {
      const item = items[nextIndex++];
      await worker(item);
    }
  });
  await Promise.all(workers);
}

/**
 * One-time cleanup for old exams whose instructions were saved many times.
 *
 * The student screens join every instruction row, so duplicate rows make the
 * instructions look repeated many times. This removes the extra rows and saves
 * one clean copy. Exams with no instructions get correct instructions from
 * their details and questions. It runs in the background for admins and
 * remembers that it already finished on this browser.
 */
export function InstructionCleanup({ enabled }: { enabled: boolean }) {
  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    if (window.localStorage.getItem(CLEANUP_KEY)) return;

    let cancelled = false;
    let failed = false;

    const run = async () => {
      try {
        let globalRows: Instruction[] = [];
        try {
          const data = await instructionApi.getByType("global");
          globalRows = Array.isArray(data) ? data : [];
        } catch {
          failed = true;
        }
        const globalResult = await cleanRows(globalRows);
        if (globalResult.failed) failed = true;

        const exams = await examApi.getAllNoPagination();
        const examList = (Array.isArray(exams) ? exams : []).filter(
          (exam: any) => Number.isFinite(Number(exam?.id)) && Number(exam?.id) > 0,
        );

        await runWithLimit(examList, 4, async (exam: any) => {
          if (cancelled) return;
          const examId = Number(exam.id);
          try {
            const rows = await instructionApi.getAll(EXAM_CONTEXT_TYPE, examId);
            const result = await cleanRows(Array.isArray(rows) ? rows : []);
            if (result.failed) {
              failed = true;
              return;
            }
            if (result.remaining === 0) {
              await addMissingExamInstructions(exam);
            }
          } catch {
            // One exam cannot block the other exams. Try it again next load.
            failed = true;
          }
        });

        if (!cancelled && !failed) {
          window.localStorage.setItem(CLEANUP_KEY, String(Date.now()));
        }
      } catch (error) {
        console.error("Instruction cleanup failed", error);
      }
    };

    void run();

    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return null;
}
