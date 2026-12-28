"use client";

import { useEffect } from "react";
import { examApi, instructionApi, type Instruction } from "@/lib/api";
import { dedupeInstructions } from "@/lib/instruction-text";

const CLEANUP_KEY = "ofijan_exam_instruction_cleanup_v1";

async function cleanRows(rows: Instruction[]): Promise<boolean> {
  if (!Array.isArray(rows) || rows.length === 0) return false;

  const sorted = [...rows].sort(
    (a, b) => (a.order_index ?? 0) - (b.order_index ?? 0) || a.id - b.id,
  );
  const result = dedupeInstructions(sorted);
  let changed = false;

  for (const item of result.changed) {
    if (!item.id) continue;
    try {
      await instructionApi.update(item.id, { content: item.content });
      changed = true;
    } catch {
      // Keep the old row. The next run will try again.
    }
  }

  for (const item of result.duplicates) {
    if (!item.id) continue;
    try {
      await instructionApi.delete(item.id);
      changed = true;
    } catch {
      // Keep the extra row. The next run will try again.
    }
  }

  return changed;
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
 * one clean copy. It runs in the background for admins and remembers that it
 * already finished on this browser.
 */
export function InstructionCleanup({ enabled }: { enabled: boolean }) {
  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    if (window.localStorage.getItem(CLEANUP_KEY)) return;

    let cancelled = false;

    const run = async () => {
      try {
        const globalRows = await instructionApi.getByType("global").catch(() => []);
        await cleanRows(Array.isArray(globalRows) ? globalRows : []);

        const exams = await examApi.getAllNoPagination();
        const ids = (Array.isArray(exams) ? exams : [])
          .map((exam: any) => Number(exam?.id))
          .filter((id: number) => Number.isFinite(id) && id > 0);

        await runWithLimit(ids, 4, async (examId) => {
          if (cancelled) return;
          try {
            const rows = await instructionApi.getAll("App\\Models\\Exam", examId);
            await cleanRows(Array.isArray(rows) ? rows : []);
          } catch {
            // One exam cannot block the other exams.
          }
        });

        if (!cancelled) {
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
