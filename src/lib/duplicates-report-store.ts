/**
 * Shared, in-memory ignore list for the exam-duplicates report.
 *
 * Lives in module scope of the Next.js server, so every admin hitting
 * /api/admin/exams/duplicates-report shares one list — unlike the old
 * localStorage approach, which was per-browser. Best-effort persistence: the
 * list survives as long as the server process does; on a fresh deploy or
 * serverless cold start it resets to empty (and the scan simply re-flags
 * everything, which is the safe default).
 */

const ignoredExamIds = new Set<number>();

export function getIgnoredExamIds(): number[] {
  return [...ignoredExamIds].sort((a, b) => a - b);
}

export function setIgnoredExamIds(ids: unknown): number[] {
  if (!Array.isArray(ids)) {
    throw new Error("ignore_exam_ids must be an array of exam ids");
  }
  ignoredExamIds.clear();
  for (const id of ids) {
    const n = Number(id);
    if (Number.isFinite(n) && n > 0) ignoredExamIds.add(Math.trunc(n));
  }
  return getIgnoredExamIds();
}

export function addIgnoredExamId(id: number): number[] {
  ignoredExamIds.add(Math.trunc(id));
  return getIgnoredExamIds();
}

export function removeIgnoredExamId(id: number): number[] {
  ignoredExamIds.delete(Math.trunc(id));
  return getIgnoredExamIds();
}

export function clearIgnoredExamIds(): number[] {
  ignoredExamIds.clear();
  return [];
}
