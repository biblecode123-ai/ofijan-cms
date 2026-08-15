// Shared question-count bucketing for exam list pages (admin, teacher, encoder).
//
// The bar chart on each role's exam list splits exams into question-count
// buckets so thin/under-built exams are visible at a glance. The bucket
// definitions, the per-exam count resolution, and the tab-matching predicate
// all live here so every role's page stays consistent.

export interface QuestionCountBucket {
  /** Matches the question-count tab value on the exams page (e.g. "1-9"). */
  tabValue: string;
  label: string;
  count: number;
  color: string;
}

// Bucket definition shared by every exam list. Order matters — buckets are
// indexed by position when tallying counts.
export const QUESTION_COUNT_BUCKETS: Omit<QuestionCountBucket, "count">[] = [
  { tabValue: "0-0", label: "No Questions", color: "#94a3b8" },
  { tabValue: "1-9", label: "Under 10", color: "#ef4444" },
  { tabValue: "10-19", label: "10 – 19", color: "#f59e0b" },
  { tabValue: "20-39", label: "20 – 39", color: "#0ea5e9" },
  { tabValue: "40-49", label: "40 – 49", color: "#8b5cf6" },
  { tabValue: "50-", label: "50+", color: "#10b981" },
];

// Best-effort question count for an exam: prefer the fields the list endpoint
// may already include (total_questions / questions_count / exam_questions_count),
// then the length of any embedded exam_questions array. Returns null when the
// count is genuinely unknown so it stays out of the buckets instead of
// masquerading as "No Questions".
export function getExamQuestionCount(e: any): number | null {
  if (!e) return null;
  const direct = e.total_questions ?? e.questions_count ?? e.exam_questions_count;
  if (typeof direct === "number" && !Number.isNaN(direct)) return direct;
  if (Array.isArray(e.exam_questions)) return e.exam_questions.length;
  if (Array.isArray(e.questions)) return e.questions.length;
  return null;
}

// Tally exams into the shared buckets. Exams with an unknown count are excluded
// from the buckets (they belong only under "All Sizes") and tallied separately
// so the chart caption stays honest.
export function buildQuestionCountBuckets(
  exams: any[],
  getCount: (e: any) => number | null = getExamQuestionCount
): { questionBucketData: QuestionCountBucket[]; unknownCountExams: number } {
  const buckets = QUESTION_COUNT_BUCKETS.map((b) => ({ ...b, count: 0 }));
  let unknown = 0;
  for (const e of exams) {
    const count = getCount(e);
    if (count == null) {
      unknown++;
      continue;
    }
    if (count === 0) buckets[0].count++;
    else if (count < 10) buckets[1].count++;
    else if (count < 20) buckets[2].count++;
    else if (count < 40) buckets[3].count++;
    else if (count < 50) buckets[4].count++;
    else buckets[5].count++;
  }
  return { questionBucketData: buckets, unknownCountExams: unknown };
}

// Whether an exam with the given count belongs in a tab ("all" matches
// everything, including unknown counts). Non-"all" tabs never include exams
// with an unknown count.
export function matchesQuestionTab(count: number | null, tabValue: string): boolean {
  if (tabValue === "all") return true;
  if (count == null) return false;
  const [min, max] = tabValue.split("-").map((s) => (s === "" ? NaN : Number(s)));
  if (Number.isNaN(max)) return count >= min;
  return count >= min && count <= max;
}
