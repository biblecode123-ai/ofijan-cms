/**
 * Pure helpers for the admin Exam Category screens — creation payloads and the
 * list normalization the table renders.
 *
 * They live outside the page component so the exact body we POST and the exact
 * rows we display can be unit-tested without mounting React (see
 * `src/lib/__tests__/exam-categories.test.ts`).
 */

/** Raw category shape as returned by the backend / proxy. */
export interface ExamCategoryRecord {
  id: number;
  name?: string;
  slug?: string;
  category_name?: string;
  description?: string;
  is_active?: boolean;
  created_at?: string;
  /** Optional counters — the backend omits them when the count is zero. */
  exam_count?: number;
  question_count?: number;
  active_exams?: number;
  total_questions?: number;
}

/** Category plus the counters the admin table displays (all guaranteed present). */
export interface CategoryWithStats extends ExamCategoryRecord {
  name: string;
  slug: string;
  description: string;
  exam_count: number;
  question_count: number;
  active_exams: number;
  total_questions: number;
}

export interface CategoryFormInput {
  name?: string | null;
  description?: string | null;
}

/**
 * Client-side gate for the create/edit dialog. Returns the message to toast,
 * or null when the form may be submitted.
 */
export function validateCategoryForm(input: CategoryFormInput): string | null {
  if (!input.name || !input.name.trim()) return "Category name is required";
  return null;
}

/**
 * Body sent to POST /exam-categories (and PUT /exam-categories/:id).
 * `category_name` is the legacy alias the backend still reads, so both keys
 * always travel together — otherwise a rename can silently blank one side.
 */
export function buildCategoryPayload(input: CategoryFormInput): {
  name: string;
  category_name: string;
  description: string;
} {
  const name = input.name ?? "";
  return {
    name,
    category_name: name,
    description: input.description ?? "",
  };
}

/**
 * Unwrap a category list response. The list arrives as a plain array from the
 * proxy but as `{ data: [...] }` (or `{ data: { data: [...] } }` when a
 * passthrough stacks another envelope) from the backend directly. Anything
 * unrecognized renders as an empty list instead of crashing the table.
 */
export function extractCategoryList(response: unknown): ExamCategoryRecord[] {
  if (!response) return [];
  if (Array.isArray(response)) return response as ExamCategoryRecord[];
  const envelope = response as { data?: unknown };
  if (Array.isArray(envelope.data)) return envelope.data as ExamCategoryRecord[];
  const nested = envelope.data as { data?: unknown } | undefined;
  if (nested && Array.isArray(nested.data)) return nested.data as ExamCategoryRecord[];
  return [];
}

/**
 * Substring filter over name/slug/description (case-insensitive) — the search
 * box on the categories table. An empty query returns the list untouched.
 */
export function filterCategoryList(
  list: ExamCategoryRecord[],
  query: string
): ExamCategoryRecord[] {
  const q = query.trim().toLowerCase();
  if (!q) return list;
  return list.filter((c) =>
    [c.name, c.slug, c.description].some((field) =>
      (field ?? "").toLowerCase().includes(q)
    )
  );
}

/**
 * Normalize one raw category for display: fill the name from the legacy
 * `category_name` column, default the text fields, and guarantee every counter
 * the table reads is a number (the backend omits them when a count is zero).
 */
export function normalizeCategoryForDisplay(raw: ExamCategoryRecord): CategoryWithStats {
  return {
    ...raw,
    name: raw.name || raw.category_name || "Unnamed",
    description: raw.description || "",
    slug: raw.slug || "",
    exam_count: raw.exam_count ?? 0,
    question_count: raw.question_count ?? 0,
    active_exams: raw.active_exams ?? 0,
    total_questions: raw.total_questions ?? raw.question_count ?? 0,
  };
}

/** `extract` + `filter` + `normalize`, i.e. the whole display pipeline. */
export function buildCategoryDisplayList(
  response: unknown,
  query = ""
): CategoryWithStats[] {
  return filterCategoryList(extractCategoryList(response), query).map(
    normalizeCategoryForDisplay
  );
}
