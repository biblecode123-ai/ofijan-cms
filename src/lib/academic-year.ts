/**
 * Academic-year normalization (exam `academic_year` labels).
 *
 * The column is CMS free text — "2017 E.C.", "2017 EC", "2017/18" and "2017"
 * all describe the same Ethiopian-calendar year. Canonicalizing on save keeps
 * the department-page year tabs (keyed by the numeric core) from splitting one
 * year across near-duplicate labels. Mirrors the frontend's
 * `shared/lib/academicYear.ts` so both surfaces group identically.
 */

/**
 * Grouping key for an academic-year label.
 *
 * - First run of digits wins: "2017 E.C." / "2017 EC" / "2017/18" → "2017".
 * - Labels with no digits at all keep a trimmed, lower-cased text key so
 *   genuinely distinct text labels ("Foundation") still group sensibly.
 * - Returns null for empty/whitespace input (treated as unclassified).
 */
export function academicYearKey(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const trimmed = String(raw).trim();
  if (trimmed === "") return null;
  const digits = trimmed.match(/\d+/);
  if (digits) return digits[0];
  return trimmed.toLowerCase().replace(/\s+/g, " ");
}

/**
 * Canonical display label for a group of academic-year labels.
 *
 * Picks the most complete variant among those sharing a key, so "2017 E.C."
 * beats "2017" and "2017/18" beats "2017/1": more characters carry more
 * information, and ties keep the first-seen label for stable rendering.
 */
export function canonicalAcademicYearLabel(
  labels: Iterable<string>,
  firstSeen?: string
): string {
  let best: string | null = null;
  for (const label of labels) {
    if (best === null || label.length > best.length) best = label;
  }
  if (best === null && firstSeen != null) return firstSeen;
  return best ?? "";
}

/**
 * Normalize raw admin input into a canonical save value.
 *
 * Whitespace is collapsed and a trailing "E.C."-style suffix is upper-cased
 * (ec → E.C.) so hand-typed variants converge on one display form while the
 * numeric core — what the year tabs actually key on — is untouched.
 */
export function normalizeAcademicYearInput(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, " ");
  if (trimmed === "") return "";
  return trimmed.replace(/\b([0-9]{3,4})\s*e\.?\s*c\.?\s*$/i, (_m, y) => `${y} E.C.`);
}

/**
 * Canonical year labels offered by default in year pickers, newest first.
 * Ethiopian calendar; 2018 E.C. ≈ 2025/26, extending back to 2011 E.C.
 * covers every exam window the platform has hosted so far.
 */
export const ACADEMIC_YEAR_OPTIONS: string[] = Array.from(
  { length: 8 },
  (_, i) => `${2018 - i} E.C.`
);

/**
 * Filter predicate for the CMS exams year filter.
 *
 * - "__none__" matches exams with no usable year label (the backfill bucket).
 * - Any other non-empty value matches by year-key, so filtering "2017 E.C."
 *   also catches variant spellings ("2017 ec", "2017/18") — the same grouping
 *   the student-facing year tabs use. Bulk-applying a canonical label to the
 *   filtered selection then collapses the whole group.
 * - An empty filter matches everything.
 */
export function matchesAcademicYearFilter(
  examYear: string | null | undefined,
  filter: string
): boolean {
  if (filter === "__none__") {
    return examYear == null || String(examYear).trim() === "";
  }
  if (!filter) return true;
  return academicYearKey(examYear) === academicYearKey(filter);
}

/** One option of the exams-page year filter dropdown. */
export interface AcademicYearFilterOption {
  /** Value posted back by the select — a canonical label or "__none__". */
  value: string;
  /** Display label; includes the exam count, e.g. "2012 E.C. (14)". */
  label: string;
  /** Exams in this year-key group (or unassigned, for "__none__"). */
  count: number;
}

/**
 * Build the exams-page year filter dropdown options with per-group counts.
 *
 * Counts are aggregated by year-key, so variant spellings ("2012",
 * "2012 ec") share one number — matching how the filter and the
 * student-facing year tabs actually group. Options that resolve to the same
 * key are collapsed (first occurrence wins, so the canonical base-list label
 * beats an extra variant), and a count is only shown when non-zero so
 * unpopulated years stay visually quiet.
 */
export function academicYearFilterOptions(
  existing: Iterable<string | null | undefined>
): AcademicYearFilterOption[] {
  const counts = new Map<string, number>();
  let none = 0;

  for (const raw of existing) {
    if (raw == null || String(raw).trim() === "") {
      none++;
      continue;
    }
    const key = academicYearKey(String(raw)) ?? String(raw).trim().toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const options: AcademicYearFilterOption[] = [
    {
      value: "__none__",
      label: none > 0 ? `No year set (${none})` : "No year set",
      count: none,
    },
  ];

  const seenKeys = new Set<string>();
  for (const year of academicYearOptionsWithExisting(existing)) {
    const key = academicYearKey(year) ?? year.toLowerCase();
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);

    const count = counts.get(key) ?? 0;
    options.push({
      value: year,
      label: count > 0 ? `${year} (${count})` : year,
      count,
    });
  }

  return options;
}

/**
 * Picker options: the canonical base list plus every distinct label already
 * in use (normalized), so admins can never accidentally orphan an existing
 * year group by removing its label from the picker. Extras keep their own
 * deterministic order — numeric ones by year (descending), text labels
 * alphabetically — and duplicates are matched case-insensitively.
 */
export function academicYearOptionsWithExisting(
  existing: Iterable<string | null | undefined>
): string[] {
  const base = [...ACADEMIC_YEAR_OPTIONS];
  const has = (list: string[], label: string) =>
    list.some((x) => x.toLowerCase() === label.toLowerCase());

  const numericExtras: string[] = [];
  const textExtras: string[] = [];
  for (const raw of existing) {
    if (raw == null) continue;
    const label = normalizeAcademicYearInput(String(raw));
    if (!label || has(base, label) || has(numericExtras, label) || has(textExtras, label)) {
      continue;
    }
    (/\d/.test(label) ? numericExtras : textExtras).push(label);
  }
  numericExtras.sort(
    (a, b) => Number(b.match(/\d+/)![0]) - Number(a.match(/\d+/)![0])
  );
  textExtras.sort((a, b) => a.localeCompare(b));

  return [...base, ...numericExtras, ...textExtras];
}
