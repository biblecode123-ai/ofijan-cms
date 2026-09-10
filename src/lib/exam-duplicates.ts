import type { Exam } from "./api";

/**
 * Exam-level duplicate detection, done purely on the frontend from the full
 * exam list (`examApi.getAllNoPagination()`).
 *
 * Detection is title-based with a normalization pass that strips the cosmetic
 * noise the 270+ exam corpus has accumulated: case, punctuation, accents,
 * parentheses and filler words. Two exams are "probable duplicates" when their
 * normalized titles match exactly; a word-overlap similarity ratio catches the
 * remaining near-misses (e.g. the same paper re-created with a year appended).
 *
 * Deliberately conservative: meaningful words ("model", "exit", "remedial")
 * and year tokens are KEPT, because exams from different years (2016 vs 2017
 * EUEE papers) are different exams even when the rest of the title matches.
 *
 * Pure functions only so the grouping is unit-testable and the page stays a
 * thin renderer.
 */

/** Words that carry no identity and are stripped before comparing titles. */
const FILLER_WORDS = new Set(["exam", "examinations", "examination", "the", "of", "for", "and", "a", "an"]);

/** "1st" → "1" before tokenizing. */
const ORDINAL_SUFFIX = /\b(\d+)(st|nd|rd|th)\b/gi;

/** Turn roman numerals (i, ii, iii, iv, v … x) into digits for comparison. */
function fromRoman(word: string): string | null {
  switch (word) {
    case "i":
      return "1";
    case "ii":
      return "2";
    case "iii":
      return "3";
    case "iv":
      return "4";
    case "v":
      return "5";
    case "vi":
      return "6";
    case "vii":
      return "7";
    case "viii":
      return "8";
    case "ix":
      return "9";
    case "x":
      return "10";
    default:
      return null;
  }
}

/**
 * Reduce a raw exam title to a comparable identity key:
 * "2017 COC Exam for BSc midwifery " and "2017 COC Exam for BSc Midwifery"
 * both collapse to "2017 bsc coc midwifery" (tokens sorted so word order and
 * punctuation placement never matter).
 */
export function normalizeExamTitle(raw: string): string {
  let s = (raw ?? "").toString().trim().toLowerCase();

  // Unify accents (é → e) and drop punctuation as separators.
  s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  s = s.replace(/[^a-z0-9\s]/g, " ");

  // Replace ordinal suffixes before tokenizing.
  s = s.replace(ORDINAL_SUFFIX, "$1");

  const tokens = s
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => fromRoman(w) ?? w)
    .filter((w) => !FILLER_WORDS.has(w))
    .sort();

  return tokens.join(" ").trim();
}

/** Word-level Dice coefficient over precomputed normalized titles — 0..1, 1 = identical. */
export function normalizedTitleSimilarity(a: string, b: string): number {
  const wa = a.split(/\s+/).filter(Boolean);
  const wb = b.split(/\s+/).filter(Boolean);
  if (wa.length === 0 || wb.length === 0) return 0;

  const countsA = new Map<string, number>();
  for (const w of wa) countsA.set(w, (countsA.get(w) ?? 0) + 1);

  let overlap = 0;
  for (const w of wb) {
    const c = countsA.get(w) ?? 0;
    if (c > 0) {
      overlap += 1;
      countsA.set(w, c - 1);
    }
  }
  return (2 * overlap) / (wa.length + wb.length);
}

/** Convenience wrapper: normalize two raw titles, then compare them. */
export function titleSimilarity(a: string, b: string): number {
  return normalizedTitleSimilarity(normalizeExamTitle(a), normalizeExamTitle(b));
}

/**
 * Canonical ordering inside a duplicate group: the exam worth keeping sorts
 * first — active over inactive, more questions over fewer, older id (the
 * original) over newer re-creations.
 */
export function compareKeep(a: Exam, b: Exam): number {
  if (a.is_active !== b.is_active) return a.is_active ? -1 : 1;
  const qa = a.total_questions ?? a.exam_questions?.length ?? 0;
  const qb = b.total_questions ?? b.exam_questions?.length ?? 0;
  if (qa !== qb) return qb - qa;
  return a.id - b.id;
}

/** The exam of a duplicate group the cleanup should keep. */
export function pickKeepExam(group: Exam[]): Exam {
  return [...group].sort(compareKeep)[0];
}

/** Above this word-overlap ratio, near-identical titles are flagged. */
const SIMILAR_THRESHOLD = 0.85;

export interface DuplicateGroup {
  /** Shared normalized identity of the first member, for display/debug. */
  key: string;
  /** Every exam in the group, sorted so the recommended "keep" is first. */
  exams: Exam[];
  /** true when every member's normalized title is identical. */
  exact: boolean;
}

/**
 * Group the exam list into duplicate families:
 * 1. Exact pass — bucket by normalized title (catches case/spacing/punctuation
 *    variants, which is what the corpus's real duplicates are).
 * 2. Similarity pass — each still-ungrouped exam is compared against every
 *    existing group's first member (star linkage, so no transitive chaining)
 *    and joins the best match above the threshold, else seeds a new group.
 *
 * Singleton groups are dropped, so only actual duplicate families come back.
 */
export function findDuplicateGroups(exams: Exam[], similarThreshold = SIMILAR_THRESHOLD): DuplicateGroup[] {
  const groups: DuplicateGroup[] = [];

  // Normalize every title once up front — the regex-heavy normalizer must not
  // run inside the O(n²) comparison loops below.
  const normalized = new Map<number, string>();
  for (const e of exams) normalized.set(e.id, normalizeExamTitle(e.exam_title ?? ""));

  // Exact pass.
  const byKey = new Map<string, Exam[]>();
  for (const e of exams) {
    const key = normalized.get(e.id) ?? "";
    if (!key) continue; // untitled/unusable exams can't be deduped
    const list = byKey.get(key) ?? [];
    list.push(e);
    byKey.set(key, list);
  }
  for (const [key, list] of byKey) {
    if (list.length > 1) groups.push({ key, exams: [...list], exact: true });
  }

  // Similarity pass over whatever the exact pass left unassigned.
  const assigned = new Set<number>(groups.flatMap((g) => g.exams.map((e) => e.id)));
  for (const e of exams) {
    if (assigned.has(e.id)) continue;
    const key = normalized.get(e.id) ?? "";
    if (!key) {
      assigned.add(e.id);
      continue;
    }
    let best: DuplicateGroup | null = null;
    let bestRatio = 0;
    for (const g of groups) {
      const ratio = normalizedTitleSimilarity(
        normalized.get(e.id) ?? "",
        normalized.get(g.exams[0].id) ?? ""
      );
      if (ratio > bestRatio) {
        bestRatio = ratio;
        best = g;
      }
    }
    if (best && bestRatio >= similarThreshold) {
      best.exams.push(e);
      best.exact = false; // absorbed a near-miss, no longer a pure exact match
    } else {
      // Singleton seed — later exams may still join it via this same pass.
      groups.push({ key, exams: [e], exact: true });
    }
    assigned.add(e.id);
  }

  return groups
    .filter((g) => g.exams.length > 1)
    .map((g) => ({ ...g, exams: [...g.exams].sort(compareKeep) }));
}

/**
 * Total count of exams that are "extra" copies — i.e. how many deletions a
 * full cleanup would perform. Used for the page header.
 */
export function countRemovableExams(groups: DuplicateGroup[]): number {
  return groups.reduce((sum, g) => sum + g.exams.length - 1, 0);
}

// ============ JUNK-EXAM SWEEP ============
// Placeholder titles, keyboard-mash titles and unusable durations. Detection
// is deliberately conservative and every finding stays REVIEWABLE in the UI
// (checkbox list + confirm) — nothing here deletes anything by itself.

/** Normalized titles that are placeholders rather than real exam names. */
const PLACEHOLDER_TITLES = new Set([
  "n a",
  "na",
  "test",
  "testing",
  "test exam",
  "untitled",
  "tbd",
  "xxx",
  "asdf",
  "asdfgh",
  "qwerty",
  "draft",
  "none",
  "new",
  "lorem ipsum",
]);

const VOWELS = /[aeiouy]/g;

/**
 * True when a single-word title is keyboard mash rather than a word
 * ("dfggdfg", "hihidx"). Requires 5+ letters so short acronyms never trip it,
 * and exempts fully-uppercase tokens (COC, EUEE, ATSAT …).
 *
 * Two signals, both tuned against real corpus words: a near-absence of vowels
 * ("dfggdfg", "qwerty", "asdfg") or an immediately repeated bigram combined
 * with a below-average vowel share ("hi|hidx"). Non-adjacent bigram repeats
 * are NOT a signal — real words like "mathematics" repeat "ma".
 */
export function isGibberishToken(token: string): boolean {
  const letters = token.replace(/[^a-z]/gi, "");
  if (letters.length < 5) return false;
  if (token === token.toUpperCase() && token.length <= 8) return false;

  const vowelRatio = (letters.match(VOWELS) ?? []).length / letters.length;
  if (vowelRatio < 0.25) return true;

  if (vowelRatio < 0.4) {
    for (let i = 0; i + 3 < letters.length; i++) {
      if (letters.slice(i, i + 2) === letters.slice(i + 2, i + 4)) return true;
    }
  }
  return false;
}

/**
 * Why an exam looks like junk — human-readable reasons for the review UI.
 * Empty array ⇒ not junk.
 */
/**
 * Light normalization for placeholder matching: unlike normalizeExamTitle this
 * KEEPS filler words — "N/A" must not lose its "a" to the filler stripper and
 * turn into "n".
 */
function normalizeTitleLoose(raw: string): string {
  return (raw ?? "")
    .toString()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function findJunkReasons(exam: Exam): string[] {
  const reasons: string[] = [];
  const raw = (exam.exam_title ?? "").toString().trim();
  const loose = normalizeTitleLoose(raw);

  if (!loose) {
    reasons.push("No title");
  } else if (PLACEHOLDER_TITLES.has(loose)) {
    reasons.push("Placeholder title");
  } else if (!normalizeExamTitle(raw)) {
    // Something is written, but it's all filler/punctuation.
    reasons.push("Title has no meaningful words");
  } else {
    const words = raw
      .split(/\s+/)
      .filter(Boolean)
      .filter((w) => !FILLER_WORDS.has(w));
    if (words.length > 0 && words.every((w) => isGibberishToken(w))) {
      reasons.push("Gibberish title");
    }
  }

  if (exam.total_time != null && exam.total_time <= 1) {
    reasons.push("1-minute duration");
  }

  return reasons;
}

/** Convenience predicate for filtering the exam list. */
export function isJunkExam(exam: Exam): boolean {
  return findJunkReasons(exam).length > 0;
}
