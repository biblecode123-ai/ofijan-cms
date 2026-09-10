import type { ExamQuestionReference, Question } from "./api";

/**
 * Content-preserving merge helpers for the duplicate-exam cleanup.
 *
 * When a duplicate exam is deleted, its questions must not be lost: unique
 * questions are re-parented ("moved") into the kept exam, while questions that
 * already exist in the kept exam (same text, type, options and correct flags)
 * are recognized as duplicates and simply die with their donor exam.
 *
 * Pure functions only — the actual API calls (questionApi.update +
 * examQuestionApi.batchAddQuestions) live in the page; these helpers decide
 * WHAT to move and what to drop, and are unit-tested.
 */

/**
 * Reduce question text to a comparable form: lowercase, accent-stripped,
 * punctuation→space, whitespace collapsed. Numbers and operators are kept
 * ("2 + 2 = 4" vs "2 x 2 = 4" stay different).
 */
export function normalizeQuestionText(raw: string): string {
  let s = (raw ?? "").toString().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  s = s.toLowerCase().replace(/[^a-z0-9\s]/g, " ");
  return s.replace(/\s+/g, " ").trim();
}

/** Comparable identity of one option: normalized text + correctness flag. */
function optionSignature(o: {
  option_text?: string;
  column_a?: string;
  column_b?: string;
  is_correct?: boolean;
}): string {
  const text = normalizeQuestionText(o.option_text ?? o.column_b ?? "");
  return `${text}|${o.is_correct ? 1 : 0}`;
}

/**
 * A stable fingerprint of a question's *content*: type, text, the multiset of
 * options (with correctness flags), the free-text answer and matching pairs.
 * Two questions with equal signatures carry the same content for a student.
 */
export function questionSignature(
  q: Pick<Question, "question_text" | "question_type"> &
    Partial<Pick<Question, "options" | "answer" | "matching_pairs">>
): string {
  const parts: string[] = [q.question_type ?? "", normalizeQuestionText(q.question_text)];

  const opts = (q.options ?? []).map(optionSignature).sort();
  if (opts.length > 0) parts.push(opts.join(";"));

  if (q.answer) parts.push(normalizeQuestionText(q.answer));

  if (q.matching_pairs && q.matching_pairs.length > 0) {
    parts.push(
      q.matching_pairs
        .map((p) => `${normalizeQuestionText(p.left_item)}=${normalizeQuestionText(p.right_item)}`)
        .sort()
        .join(";")
    );
  }

  return parts.join("::");
}

/** True when two questions carry identical content (see questionSignature). */
export function areQuestionsIdentical(
  a: Parameters<typeof questionSignature>[0],
  b: Parameters<typeof questionSignature>[0]
): boolean {
  // Empty text is not meaningful content — never treat two empty questions as
  // identical duplicates of each other.
  if (normalizeQuestionText(a.question_text).length === 0) return false;
  return questionSignature(a) === questionSignature(b);
}

export interface ExamMergePlan {
  /** Donor question ids that must be re-parented into the kept exam. */
  moveQuestionIds: number[];
  /** Donor question ids identical to a kept/donor question — dropped with the donor exam. */
  duplicateQuestionIds: number[];
}

/**
 * Decide the fate of a donor exam's questions relative to the kept exam.
 *
 * Safety property: when a reference's question payload is missing (API didn't
 * embed it), the question is conservatively MOVED, never silently dropped —
 * it's better to duplicate content than to lose it.
 *
 * Donor questions identical to each other (but not to the keep exam) count as
 * duplicates too: the first one is moved, the rest are dropped.
 */
export function planExamMerge(
  keepRefs: ExamQuestionReference[] | undefined,
  donorRefs: ExamQuestionReference[] | undefined
): ExamMergePlan {
  const keptSignatures = new Set<string>();
  for (const ref of keepRefs ?? []) {
    if (ref?.question) keptSignatures.add(questionSignature(ref.question));
  }

  const plan: ExamMergePlan = { moveQuestionIds: [], duplicateQuestionIds: [] };
  const movedSignatures = new Set<string>();

  for (const ref of donorRefs ?? []) {
    const sig = ref?.question ? questionSignature(ref.question) : null;
    if (sig !== null && (keptSignatures.has(sig) || movedSignatures.has(sig))) {
      plan.duplicateQuestionIds.push(ref.question_id);
    } else {
      plan.moveQuestionIds.push(ref.question_id);
      if (sig !== null) movedSignatures.add(sig);
    }
  }

  return plan;
}
