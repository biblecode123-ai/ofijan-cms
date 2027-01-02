/**
 * Local implementation of the question quality endpoints.
 *
 * The Laravel backend has no working /questions/quality route: /questions/{id}
 * catches "quality" and answers 404 "Question not found", and
 * /questions/quality/statistics does not exist. This module computes the same
 * data from the question list the backend does serve (/questions), so the CMS
 * quality badges, filters and statistics keep working.
 */
import os from "node:os";
import path from "node:path";
import fs from "node:fs";

export interface QualityLabel {
  label: string;
  type: "complete" | "missing_correct_answer" | "missing_explanation" | "missing_topic";
}

export interface QualityRow {
  id: number;
  question_id: number;
  question: string | null;
  course: string | null;
  chapter: string | null;
  topic: string | null;
  labels: QualityLabel[];
  is_complete: boolean;
  // Extra fields used by the Question quality dashboard.
  question_type?: string | null;
  difficulty?: string | null;
  course_id?: number | null;
  chapter_id?: number | null;
  topic_id?: number | null;
  sub_topic_id?: number | null;
  department_id?: number | null;
  /** Every department the question belongs to through its course or explicit assignment. */
  department_ids?: number[];
  exam_id?: number | null;
  has_answer?: boolean;
  has_valid_options?: boolean;
  explanation_length?: number;
  created_at?: string | null;
  approved?: boolean | null;
}

export interface QualityStatistics {
  complete_questions: number;
  incomplete_questions: number;
  missing_correct_answer: number;
  missing_explanation: number;
  missing_topic: number;
}

const LABEL_TEXT: Record<string, string> = {
  missing_correct_answer: "Missing Correct Answer",
  missing_explanation: "Missing Explanation",
  missing_topic: "Missing Topic",
};

function hasCorrectAnswer(q: any): boolean {
  const options = Array.isArray(q?.options) ? q.options : [];
  if (options.some((o: any) => o?.is_correct === true || o?.is_correct === 1 || o?.is_correct === "1")) {
    return true;
  }
  return Boolean((typeof q?.answer === "string" && q.answer.trim()) || (typeof q?.correct_answer === "string" && q.correct_answer.trim()));
}

type QualityLookup = {
  courses?: Map<number, string>;
  chapters?: Map<number, string>;
  topics?: Map<number, string>;
  courseDepartments?: Map<number, number[]>;
};

const OPTION_QUESTION_TYPES = ["multiple_choice", "mcq", "true_false", "matching"];

/** Build the quality labels for one backend question object. */
export function computeQuality(q: any, lookup?: QualityLookup): QualityRow {
  const missing: string[] = [];
  if (!hasCorrectAnswer(q)) missing.push("missing_correct_answer");
  const explanation = typeof q?.explanation === "string" ? q.explanation.trim() : "";
  if (!explanation) missing.push("missing_explanation");
  const topicId = q?.topic_id ? Number(q.topic_id) : null;
  const courseId = q?.course_id ? Number(q.course_id) : null;
  const chapterId = q?.chapter_id ? Number(q.chapter_id) : null;
  const subTopicId = q?.sub_topic_id ? Number(q.sub_topic_id) : null;
  if (!topicId) missing.push("missing_topic");

  const labels: QualityLabel[] = missing.length === 0
    ? [{ type: "complete", label: "Complete" }]
    : missing.map((type) => ({ type: type as QualityLabel["type"], label: LABEL_TEXT[type] }));

  const id = Number(q?.id);
  const topicName =
    q?.topic?.topic_name ||
    q?.topic?.name ||
    (topicId && lookup?.topics?.get(topicId)) ||
    null;
  const courseName = (courseId && lookup?.courses?.get(courseId)) || null;
  const chapterName = (chapterId && lookup?.chapters?.get(chapterId)) || null;

  const rawType = typeof q?.question_type === "string" ? q.question_type.toLowerCase() : "";
  const optionsArr = Array.isArray(q?.options) ? q.options : [];
  const hasCorrectOption = optionsArr.some((o: any) => o?.is_correct === true || o?.is_correct === 1 || o?.is_correct === "1");
  const needsOptions = OPTION_QUESTION_TYPES.includes(rawType);
  const answerText = (typeof q?.answer === "string" && q.answer.trim()) || (typeof q?.correct_answer === "string" && q.correct_answer.trim());
  const explicitDepartmentId = q?.department_id ? Number(q.department_id) : null;
  const courseDepartmentIds = courseId ? (lookup?.courseDepartments?.get(courseId) ?? []) : [];
  const departmentIds = Array.from(new Set([
    ...courseDepartmentIds,
    ...(explicitDepartmentId ? [explicitDepartmentId] : []),
  ])).filter((id) => Number.isFinite(id) && id > 0).sort((a, b) => a - b);
  // Keep the legacy singular field only when the department is unambiguous.
  // Never silently choose the first department of a shared course.
  const departmentId = explicitDepartmentId ?? (departmentIds.length === 1 ? departmentIds[0] : null);

  return {
    id,
    question_id: id,
    question: q?.question_text ?? q?.question ?? null,
    course: courseName,
    chapter: chapterName,
    topic: topicName,
    labels,
    is_complete: missing.length === 0,
    question_type: rawType || null,
    difficulty: typeof q?.difficulty === "string" && q.difficulty.trim() ? q.difficulty.trim().toLowerCase() : null,
    course_id: courseId,
    chapter_id: chapterId,
    topic_id: topicId,
    sub_topic_id: subTopicId,
    department_id: departmentId,
    department_ids: departmentIds,
    exam_id: q?.exam_id ? Number(q.exam_id) : (q?.exam?.id ? Number(q.exam.id) : null),
    has_answer: Boolean(hasCorrectOption || answerText),
    has_valid_options: needsOptions ? optionsArr.length >= 2 && hasCorrectOption : false,
    explanation_length: explanation.length,
    created_at: typeof q?.created_at === "string" ? q.created_at : null,
    approved: typeof q?.approved === "boolean" ? q.approved : null,
  };
}

/** True when a question belongs to a department, including shared-course membership. */
export function questionBelongsToDepartment(
  row: Pick<QualityRow, "department_id" | "department_ids">,
  departmentId: number,
): boolean {
  return Number(row.department_id) === departmentId
    || (Array.isArray(row.department_ids) && row.department_ids.some((id) => Number(id) === departmentId));
}

export function computeStatistics(rows: QualityRow[]): QualityStatistics {
  const stats: QualityStatistics = {
    complete_questions: 0,
    incomplete_questions: 0,
    missing_correct_answer: 0,
    missing_explanation: 0,
    missing_topic: 0,
  };
  for (const row of rows) {
    if (row.is_complete) stats.complete_questions++;
    else stats.incomplete_questions++;
    for (const l of row.labels) {
      if (l.type === "missing_correct_answer") stats.missing_correct_answer++;
      if (l.type === "missing_explanation") stats.missing_explanation++;
      if (l.type === "missing_topic") stats.missing_topic++;
    }
  }
  return stats;
}

function backendHeaders(authHeader: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-Requested-With": "XMLHttpRequest",
  };
  if (authHeader) headers.Authorization = authHeader;
  return headers;
}

function backendV1(backendUrl: string): string {
  return `${backendUrl.replace(/\/api\/?$/, "")}/api/v1`;
}

function pollingTotal(json: any): { total: number; perPage: number } {
  const p = json?.meta?.pagination || {};
  const total = Number(p.total ?? json?.meta?.total ?? json?.total ?? 0);
  const perPage = Number(p.per_page ?? json?.per_page ?? 100) || 100;
  return { total, perPage };
}

/** Fetch one page of backend questions (backend caps per_page at 100). */
async function fetchQuestionPage(backendUrl: string, authHeader: string | null, page: number, perPage = 100): Promise<{ data: any[]; total: number }> {
  const url = `${backendV1(backendUrl)}/questions?per_page=${Math.min(perPage, 100)}&page=${page}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, { headers: backendHeaders(authHeader), cache: "no-store" });
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) throw Object.assign(new Error("Unauthorized"), { status: res.status });
        throw new Error(`Backend returned ${res.status}`);
      }
      const json = await res.json();
      return { data: Array.isArray(json?.data) ? json.data : [], total: pollingTotal(json).total };
    } catch (e) {
      if (attempt === 1) throw e;
      await new Promise((r) => setTimeout(r, 300));
    }
  }
  return { data: [], total: 0 };
}

// ── Course / chapter lookup names (cached in memory) ───────────────────────
type Lookup = {
  courses: Map<number, string>;
  chapters: Map<number, string>;
  topics: Map<number, string>;
  courseDepartments: Map<number, number[]>;
};
let lookupCache: { at: number; lookup: Lookup } | null = null;
const LOOKUP_TTL = 30 * 60 * 1000;

async function fetchPagedList(backendUrl: string, authHeader: string | null, path: string): Promise<any[]> {
  const all: any[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const res = await fetch(`${backendV1(backendUrl)}${path}?per_page=100&page=${page}`, {
      headers: backendHeaders(authHeader),
      cache: "no-store",
    });
    if (!res.ok) break;
    const json = await res.json();
    const data = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
    all.push(...data);
    const p = json?.meta?.pagination || json?.meta || {};
    const last = Number(p.total_pages ?? p.last_page ?? 1);
    totalPages = Math.min(Number.isFinite(last) ? last : 1, 50);
    page++;
  } while (page <= totalPages);
  return all;
}

async function getLookup(backendUrl: string, authHeader: string | null): Promise<Lookup> {
  if (lookupCache && Date.now() - lookupCache.at < LOOKUP_TTL) return lookupCache.lookup;
  const lookup: Lookup = { courses: new Map(), chapters: new Map(), topics: new Map(), courseDepartments: new Map() };
  const [courses, chapters] = await Promise.allSettled([
    fetchPagedList(backendUrl, authHeader, "/courses"),
    fetchPagedList(backendUrl, authHeader, "/chapters"),
  ]);
  if (courses.status === "fulfilled") {
    for (const c of courses.value) {
      const id = Number(c?.id);
      if (id) lookup.courses.set(id, c?.name || c?.title || c?.code || `Course ${id}`);
      const deptIds: number[] = Array.isArray(c?.departments)
        ? c.departments.map((d: any) => Number(d?.id ?? d)).filter((n: number) => Number.isFinite(n) && n > 0)
        : [];
      if (id && deptIds.length > 0) lookup.courseDepartments.set(id, deptIds);
    }
  }
  if (chapters.status === "fulfilled") {
    for (const c of chapters.value) {
      const id = Number(c?.id);
      if (id) lookup.chapters.set(id, c?.name || c?.title || `Chapter ${id}`);
    }
  }
  lookupCache = { at: Date.now(), lookup };
  return lookup;
}

// ── Full-corpus snapshot (for statistics, search and quality filters) ──────
const SNAPSHOT_FILE = path.join(os.tmpdir(), "ofijan-question-quality-snapshot-v2.json");
const PARTIAL_FILE = path.join(os.tmpdir(), "ofijan-question-quality-snapshot-v2-partial.json");
const SNAPSHOT_TTL = 30 * 60 * 1000; // 30 minutes
const PARTIAL_TTL = 2 * 60 * 60 * 1000; // 2 hours

interface Snapshot {
  /** Completion time. 0 while the snapshot is still being built. */
  builtAt: number;
  rows: QualityRow[];
  complete?: boolean;
  total?: number;
}

let snapshotCache: Snapshot | null = null;
let snapshotBuild: Promise<Snapshot> | null = null;
let snapshotProgress = { loaded: 0, total: 0 };

function loadSnapshotFromDisk(): Snapshot | null {
  try {
    if (!fs.existsSync(SNAPSHOT_FILE)) return null;
    const parsed = JSON.parse(fs.readFileSync(SNAPSHOT_FILE, "utf8"));
    if (parsed && Array.isArray(parsed.rows) && typeof parsed.builtAt === "number") {
      return { builtAt: parsed.builtAt, rows: parsed.rows, complete: true, total: parsed.rows.length };
    }
  } catch {
    // ignore corrupt cache
  }
  return null;
}

function saveSnapshotToDisk(snapshot: Snapshot): void {
  try {
    fs.writeFileSync(SNAPSHOT_FILE, JSON.stringify(snapshot));
  } catch {
    // disk cache is optional
  }
}

interface PartialSnapshot {
  savedAt: number;
  total: number;
  rows: QualityRow[];
  pages: number[];
}

function loadPartialFromDisk(): PartialSnapshot | null {
  try {
    if (!fs.existsSync(PARTIAL_FILE)) return null;
    const parsed = JSON.parse(fs.readFileSync(PARTIAL_FILE, "utf8"));
    if (
      parsed &&
      Array.isArray(parsed.rows) &&
      Array.isArray(parsed.pages) &&
      typeof parsed.savedAt === "number" &&
      Date.now() - parsed.savedAt < PARTIAL_TTL
    ) {
      return parsed as PartialSnapshot;
    }
  } catch {
    // ignore corrupt partial file
  }
  return null;
}

function savePartialToDisk(partial: PartialSnapshot): void {
  try {
    fs.writeFileSync(PARTIAL_FILE, JSON.stringify(partial));
  } catch {
    // partial cache is optional
  }
}

function removePartialFromDisk(): void {
  try {
    if (fs.existsSync(PARTIAL_FILE)) fs.unlinkSync(PARTIAL_FILE);
  } catch {
    // ignore
  }
}

async function buildSnapshot(backendUrl: string, authHeader: string | null): Promise<Snapshot> {
  // When there is no snapshot at all, expose the rows as they arrive so requests
  // can answer with partial data. When a stale snapshot exists, keep serving it
  // and swap in the new one only when the rebuild finishes.
  const exposePartial = !snapshotCache;
  const first = await fetchQuestionPage(backendUrl, authHeader, 1, 100);
  const total = first.total;
  const cap = 100;
  const totalPages = Math.max(1, Math.ceil(total / cap));

  // Resume a saved partial build (for example after a dev server restart).
  let rows: QualityRow[] = [];
  const fetchedPages = new Set<number>();
  if (!snapshotCache) {
    const partial = loadPartialFromDisk();
    if (partial && partial.total === total && partial.rows.length > 0) {
      rows = partial.rows;
      for (const p of partial.pages) fetchedPages.add(Number(p));
    }
  }
  snapshotProgress = { loaded: rows.length, total };
  if (exposePartial) {
    snapshotCache = { builtAt: 0, rows, complete: false, total };
  }
  const lookup = await getLookup(backendUrl, authHeader).catch(() => undefined);

  const collect = (data: any[], page: number) => {
    if (fetchedPages.has(page)) return;
    fetchedPages.add(page);
    for (const q of data) rows.push(computeQuality(q, lookup));
    snapshotProgress.loaded = rows.length;
  };
  collect(first.data, 1);

  let nextPage = 2;
  const concurrency = Math.min(20, Math.max(1, totalPages - 1));
  let pagesSinceSave = 0;

  async function worker() {
    while (true) {
      const page = nextPage++;
      if (page > totalPages) return;
      if (fetchedPages.has(page)) continue;
      const { data } = await fetchQuestionPage(backendUrl, authHeader, page, cap);
      collect(data, page);
      pagesSinceSave++;
      if (pagesSinceSave >= 50) {
        pagesSinceSave = 0;
        savePartialToDisk({ savedAt: Date.now(), total, rows, pages: Array.from(fetchedPages) });
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));

  const snapshot: Snapshot = { builtAt: Date.now(), rows, complete: true, total };
  snapshotCache = snapshot;
  saveSnapshotToDisk(snapshot);
  removePartialFromDisk();
  return snapshot;
}

function startSnapshotBuild(backendUrl: string, authHeader: string | null): Promise<Snapshot> {
  if (!snapshotBuild) {
    snapshotBuild = buildSnapshot(backendUrl, authHeader).finally(() => {
      snapshotBuild = null;
    });
  }
  return snapshotBuild;
}

interface SnapshotState {
  snapshot: Snapshot | null;
  complete: boolean;
  building: boolean;
  progress: { loaded: number; total: number };
}

/**
 * Read the current snapshot without waiting. Starts a background build when the
 * snapshot is missing or stale, and returns whatever rows are available now.
 */
function getSnapshotState(backendUrl: string, authHeader: string | null): SnapshotState {
  if (!snapshotCache) {
    const disk = loadSnapshotFromDisk();
    if (disk) snapshotCache = disk;
  }
  const complete = !!snapshotCache && snapshotCache.complete !== false;
  const fresh = complete && Date.now() - snapshotCache!.builtAt < SNAPSHOT_TTL;
  if (!fresh && !snapshotBuild) {
    startSnapshotBuild(backendUrl, authHeader).catch(() => {});
  }
  return {
    snapshot: snapshotCache,
    complete,
    building: !!snapshotBuild,
    progress: { loaded: snapshotProgress.loaded, total: snapshotProgress.total },
  };
}

/**
 * Same as getSnapshotState, but on a cold start waits at most 1.5 seconds for
 * the first pages so the response carries some data instead of an empty list.
 */
async function getSnapshotForRequest(backendUrl: string, authHeader: string | null): Promise<SnapshotState> {
  let state = getSnapshotState(backendUrl, authHeader);
  if (!state.snapshot && snapshotBuild) {
    await Promise.race([
      snapshotBuild.catch(() => null),
      new Promise((resolve) => setTimeout(resolve, 1500)),
    ]);
    state = getSnapshotState(backendUrl, authHeader);
  }
  return state;
}

/**
 * Rows used for department exports and mapping/review workflows.
 * These workflows must never silently operate on a partial cold-start snapshot.
 */
export async function getQualityRowsForReview(backendUrl: string, authHeader: string | null): Promise<QualityRow[]> {
  const snapshot = await startSnapshotBuild(backendUrl, authHeader);
  if (snapshot.complete === false) {
    throw new Error("The question-bank snapshot is incomplete. Please retry the export.");
  }
  return snapshot.rows;
}

function parseFilters(searchParams: URLSearchParams): { search: string; filters: string[] } {
  const search = (searchParams.get("search") || "").trim();
  const filters = [
    ...searchParams.getAll("quality[]"),
    ...searchParams.getAll("quality"),
  ].filter(Boolean);
  return { search, filters };
}

function filterRows(rows: QualityRow[], search: string, filters: string[]): QualityRow[] {
  return rows.filter((row) => {
    if (search) {
      const needle = search.toLowerCase();
      const matchesText = (row.question || "").toLowerCase().includes(needle) || String(row.id).includes(needle);
      if (!matchesText) return false;
    }
    if (filters.length > 0) {
      const ok = filters.some((f) => {
        if (f === "complete") return row.is_complete;
        if (f === "incomplete") return !row.is_complete;
        return row.labels.some((l) => l.type === f);
      });
      if (!ok) return false;
    }
    return true;
  });
}

/**
 * GET /questions/quality?page=&per_page=&search=&quality[]=
 */
export async function handleQuestionQualityList(request: Request, backendUrl: string, authHeader: string | null): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const page = Math.max(1, Number(params.get("page") || 1) || 1);
  const perPage = Math.max(1, Math.min(1000, Number(params.get("per_page") || 10) || 10));
  const { search, filters } = parseFilters(params);

  try {
    // Fast path: no search/filter needs only the requested slice of questions.
    if (!search && filters.length === 0) {
      const cap = 100;
      const startIndex = (page - 1) * perPage;
      const endIndex = startIndex + perPage; // exclusive
      const firstPage = Math.floor(startIndex / cap) + 1;
      const lastPage = Math.floor((endIndex - 1) / cap) + 1;

      const pages = await Promise.all(
        Array.from({ length: lastPage - firstPage + 1 }, (_, i) => fetchQuestionPage(backendUrl, authHeader, firstPage + i, cap)),
      );
      const total = pages[0]?.total ?? 0;
      const all = pages.flatMap((p) => p.data);
      const slice = all.slice(startIndex - (firstPage - 1) * cap, startIndex - (firstPage - 1) * cap + perPage);
      const needsNames = slice.some((q) => (q?.course_id || q?.chapter_id) && !q?.topic);
      const lookup = needsNames ? await getLookup(backendUrl, authHeader).catch(() => undefined) : undefined;
      const rows = slice.map((q) => computeQuality(q, lookup));
      const lastPageNum = Math.max(1, Math.ceil(total / perPage));
      return Response.json({
        success: true,
        data: rows,
        meta: { current_page: page, per_page: perPage, total, last_page: lastPageNum, total_pages: lastPageNum },
      });
    }

    const state = await getSnapshotForRequest(backendUrl, authHeader);
    const filtered = filterRows(state.snapshot?.rows || [], search, filters);
    const total = filtered.length;
    const start = (page - 1) * perPage;
    const rows = filtered.slice(start, start + perPage);
    const lastPageNum = Math.max(1, Math.ceil(total / perPage));
    return Response.json({
      success: true,
      data: rows,
      meta: { current_page: page, per_page: perPage, total, last_page: lastPageNum, total_pages: lastPageNum },
      partial: !state.complete,
      progress: state.progress,
    });
  } catch (e: any) {
    const status = e?.status === 401 || e?.status === 403 ? e.status : 502;
    return Response.json({ success: false, message: e?.message || "Failed to compute question quality" }, { status });
  }
}

/**
 * GET /questions/quality/statistics
 */
export async function handleQuestionQualityStatistics(backendUrl: string, authHeader: string | null): Promise<Response> {
  try {
    const state = await getSnapshotForRequest(backendUrl, authHeader);
    const stats = computeStatistics(state.snapshot?.rows || []);
    const partial = !state.complete;
    // fetchApi unwraps `data` for this endpoint, so keep partial/progress inside it.
    return Response.json({
      success: true,
      data: { ...stats, partial, progress: state.progress },
      partial,
      progress: state.progress,
    });
  } catch (e: any) {
    const status = e?.status === 401 || e?.status === 403 ? e.status : 502;
    return Response.json({ success: false, message: e?.message || "Failed to compute question quality statistics" }, { status });
  }
}

// ── Admin Question quality dashboard ───────────────────────────────────────
// The backend has no /admin/question-quality routes. These handlers compute the
// summary and drill-down lists from the same cached question snapshot.

const ANSWER_NOT_NEEDED_TYPES = ["essay", "text", "open"];
const SHORT_EXPLANATION_MAX = 60;

interface DashboardFilters {
  department_id?: number;
  course_id?: number;
  chapter_id?: number;
  topic_id?: number;
  sub_topic_id?: number;
  exam_id?: number;
  batch_id?: number;
  question_type?: string;
  review_status?: string;
}

function parseDashboardFilters(params: URLSearchParams): DashboardFilters {
  const num = (key: string): number | undefined => {
    const raw = params.get(key);
    if (!raw) return undefined;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : undefined;
  };
  return {
    department_id: num("department_id"),
    course_id: num("course_id"),
    chapter_id: num("chapter_id"),
    topic_id: num("topic_id"),
    sub_topic_id: num("sub_topic_id"),
    exam_id: num("exam_id"),
    batch_id: num("batch_id"),
    question_type: params.get("question_type") || undefined,
    review_status: params.get("review_status") || undefined,
  };
}

function needsAnswer(row: QualityRow): boolean {
  return !ANSWER_NOT_NEEDED_TYPES.includes((row.question_type || "").toLowerCase());
}

function isOptionType(row: QualityRow): boolean {
  return OPTION_QUESTION_TYPES.includes((row.question_type || "").toLowerCase());
}

function hasExplanationText(row: QualityRow): boolean {
  return (row.explanation_length || 0) > 0;
}

function rowHasText(row: QualityRow): boolean {
  return Boolean(row.question && row.question.trim());
}

function filterDashboardRows(rows: QualityRow[], f: DashboardFilters): QualityRow[] {
  // Review status and batches are not available from the question list endpoint,
  // so filtering by them yields no matches rather than wrong ones.
  if (f.batch_id || f.review_status) return [];
  return rows.filter((row) => {
    if (f.department_id && !questionBelongsToDepartment(row, f.department_id)) return false;
    if (f.course_id && Number(row.course_id) !== f.course_id) return false;
    if (f.chapter_id && Number(row.chapter_id) !== f.chapter_id) return false;
    if (f.topic_id && Number(row.topic_id) !== f.topic_id) return false;
    if (f.sub_topic_id && Number(row.sub_topic_id) !== f.sub_topic_id) return false;
    if (f.exam_id && Number(row.exam_id) !== f.exam_id) return false;
    if (f.question_type) {
      const type = f.question_type.toLowerCase();
      if (type === "unset") {
        if (row.question_type) return false;
      } else if ((row.question_type || "") !== type) {
        return false;
      }
    }
    return true;
  });
}

function matchesMetric(row: QualityRow, metric: string): boolean {
  switch (metric) {
    case "missing_text":
      return !rowHasText(row);
    case "invalid_options":
      return isOptionType(row) && !row.has_valid_options;
    case "missing_answer":
      return needsAnswer(row) && !row.has_answer;
    case "unverified_answer":
      return needsAnswer(row);
    case "missing_explanation":
      return !hasExplanationText(row);
    case "short_explanation":
      return hasExplanationText(row) && (row.explanation_length || 0) < SHORT_EXPLANATION_MAX;
    case "fully_mapped":
      return Boolean(row.topic_id);
    case "partially_mapped":
      return !row.topic_id && Boolean(row.course_id || row.chapter_id);
    case "unmapped":
      return !row.topic_id && !row.course_id && !row.chapter_id;
    default:
      // multiples / invalid places / review data are not present in the question list.
      return false;
  }
}

export async function handleQuestionQualityDashboardSummary(request: Request, backendUrl: string, authHeader: string | null): Promise<Response> {
  try {
    const params = new URL(request.url).searchParams;
    const filters = parseDashboardFilters(params);
    const state = await getSnapshotForRequest(backendUrl, authHeader);
    const rows = filterDashboardRows(state.snapshot?.rows || [], filters);

    const total = rows.length;
    let with_text = 0;
    let options_apply = 0;
    let with_valid_options = 0;
    let answer_needed = 0;
    let with_answer = 0;
    let with_explanation = 0;
    let fully_mapped = 0;
    let partially_mapped = 0;
    let unmapped = 0;
    let complete_explanation = 0;
    let short_explanation = 0;
    const byType: Record<string, number> = {};
    const byDifficulty: Record<string, number> = {};
    const byCourseMap = new Map<number | null, { course_id: number | null; course_name: string; total: number; missing_answer: number; missing_explanation: number; fully_mapped: number; needs_academic_review: number }>();

    for (const row of rows) {
      if (rowHasText(row)) with_text++;
      const optionType = isOptionType(row);
      if (optionType) {
        options_apply++;
        if (row.has_valid_options) with_valid_options++;
      }
      const answerNeeded = needsAnswer(row);
      if (answerNeeded) {
        answer_needed++;
        if (row.has_answer) with_answer++;
      }
      const hasExp = hasExplanationText(row);
      if (hasExp) {
        with_explanation++;
        if ((row.explanation_length || 0) >= SHORT_EXPLANATION_MAX) complete_explanation++;
        else short_explanation++;
      }
      const mapped = Boolean(row.topic_id);
      const partial = !mapped && Boolean(row.course_id || row.chapter_id);
      if (mapped) fully_mapped++;
      else if (partial) partially_mapped++;
      else unmapped++;

      const typeKey = row.question_type || "unset";
      byType[typeKey] = (byType[typeKey] || 0) + 1;
      const diffKey = row.difficulty || "unset";
      byDifficulty[diffKey] = (byDifficulty[diffKey] || 0) + 1;

      const courseKey = row.course_id ?? null;
      let courseEntry = byCourseMap.get(courseKey);
      if (!courseEntry) {
        courseEntry = {
          course_id: courseKey,
          course_name: row.course || "No course",
          total: 0,
          missing_answer: 0,
          missing_explanation: 0,
          fully_mapped: 0,
          needs_academic_review: 0,
        };
        byCourseMap.set(courseKey, courseEntry);
      }
      courseEntry.total++;
      if (answerNeeded && !row.has_answer) courseEntry.missing_answer++;
      if (!hasExp) courseEntry.missing_explanation++;
      if (mapped) courseEntry.fully_mapped++;
    }

    const by_course = Array.from(byCourseMap.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 50);

    const summary = {
      filters,
      generated_at: new Date().toISOString(),
      partial: !state.complete,
      progress: state.progress,
      // The question list carries no AI review or batch records, so these
      // groups are reported as unavailable instead of as zero counts.
      review_data_available: false,
      batch_data_available: false,
      total,
      completeness: {
        with_text,
        missing_text: total - with_text,
        options_apply,
        with_valid_options,
        invalid_options: options_apply - with_valid_options,
        answer_needed,
        with_answer,
        missing_answer: answer_needed - with_answer,
        answer_not_needed: total - answer_needed,
        with_explanation,
        missing_explanation: total - with_explanation,
      },
      classification: {
        fully_mapped,
        partially_mapped,
        unmapped,
        multiple_places: 0,
        invalid_places: 0,
        places_awaiting_review: 0,
      },
      verification: {
        verified_answer: 0,
        unverified_answer: answer_needed,
        answer_needs_correction: 0,
        complete_explanation,
        short_explanation,
        needs_academic_review: 0,
      },
      workflow: {
        exported_packages: 0,
        exported_questions: 0,
        imported_questions: 0,
        awaiting_approval: 0,
        flagged: 0,
        approved: 0,
        rejected: 0,
        skipped: 0,
        failed_validation: 0,
        batches: { in_review: 0, completed: 0, cancelled: 0 },
      },
      by_course,
      by_type: byType,
      by_difficulty: byDifficulty,
      definitions: {
        missing_text: "Questions with no question text.",
        invalid_options: "Option questions with fewer than two options or no correct option.",
        missing_answer: "Questions that need an answer but have no correct option or answer text.",
        missing_explanation: "Questions with no explanation.",
        short_explanation: `Questions with an explanation shorter than ${SHORT_EXPLANATION_MAX} characters.`,
        fully_mapped: "Questions placed on a topic.",
        partially_mapped: "Questions with a course or chapter but no topic.",
        unmapped: "Questions with no course, chapter or topic.",
      },
    };

    return Response.json({ success: true, data: summary });
  } catch (e: any) {
    const status = e?.status === 401 || e?.status === 403 ? e.status : 502;
    return Response.json({ success: false, message: e?.message || "Failed to compute question quality summary" }, { status });
  }
}

export async function handleQuestionQualityDashboardQuestions(request: Request, backendUrl: string, authHeader: string | null): Promise<Response> {
  try {
    const params = new URL(request.url).searchParams;
    const filters = parseDashboardFilters(params);
    const metric = params.get("metric") || "";
    const page = Math.max(1, Number(params.get("page") || 1) || 1);
    const perPage = Math.max(1, Math.min(200, Number(params.get("per_page") || 25) || 25));

    const isReviewMetric = metric.startsWith("review_");
    const needsReviewData = isReviewMetric || Boolean(filters.review_status) || Boolean(filters.batch_id);
    if (needsReviewData) {
      return Response.json({
        success: true,
        data: [],
        current_page: 1,
        last_page: 1,
        per_page: perPage,
        total: 0,
        available: false,
        message: "AI review and batch data is not available from the question list.",
      });
    }

    const state = await getSnapshotForRequest(backendUrl, authHeader);
    const filtered = filterDashboardRows(state.snapshot?.rows || [], filters).filter((row) => matchesMetric(row, metric));
    const total = filtered.length;
    const start = (page - 1) * perPage;
    const rows = filtered.slice(start, start + perPage).map((row) => ({
      id: row.id,
      preview: row.question ? row.question.slice(0, 300) : "",
      question_type: row.question_type ?? null,
      course_id: row.course_id ?? null,
      chapter_id: row.chapter_id ?? null,
      topic_id: row.topic_id ?? null,
      difficulty: row.difficulty ?? null,
    }));
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    return Response.json({
      success: true,
      data: rows,
      current_page: page,
      last_page: lastPage,
      per_page: perPage,
      total,
      partial: !state.complete,
      progress: state.progress,
    });
  } catch (e: any) {
    const status = e?.status === 401 || e?.status === 403 ? e.status : 502;
    return Response.json({ success: false, message: e?.message || "Failed to compute question quality list" }, { status });
  }
}

// ── Topic analytics (computed locally; the backend has no working route) ───
// The backend has no /admin/questions/by-topic-analytics route, and
// /admin/questions/topic/{id} answers 404. Both are computed from the same
// cached question snapshot used by the question quality dashboard.

export interface TopicAnalyticsRow {
  id: number;
  topic_name: string;
  question_count: number;
  difficulty_distribution: { easy: number; medium: number; hard: number };
  exam_usage_count: number;
  recent_activity: number;
  popularity_score: number;
  tags: string[];
  learning_objectives_count: number;
  created_at: string | null;
  updated_at: string | null;
}

const RECENT_ACTIVITY_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * GET /admin/questions/by-topic-analytics?limit=&include_inactive=
 */
export async function handleQuestionTopicAnalytics(request: Request, backendUrl: string, authHeader: string | null): Promise<Response> {
  try {
    const params = new URL(request.url).searchParams;
    const limit = Math.max(1, Math.min(50, Number(params.get("limit") || 5) || 5));
    const state = await getSnapshotForRequest(backendUrl, authHeader);
    const rows = state.snapshot?.rows || [];
    const recentCutoff = Date.now() - RECENT_ACTIVITY_WINDOW_MS;
    const byTopic = new Map<number, TopicAnalyticsRow & { exams: Set<number> }>();

    for (const row of rows) {
      // Questions without a topic go into one Unassigned row so their recent
      // activity stays visible instead of being dropped.
      const topicId = row.topic_id ? Number(row.topic_id) : 0;
      let entry = byTopic.get(topicId);
      if (!entry) {
        entry = {
          id: topicId,
          topic_name: topicId ? (row.topic || `Topic ${topicId}`) : "Unassigned",
          question_count: 0,
          difficulty_distribution: { easy: 0, medium: 0, hard: 0 },
          exam_usage_count: 0,
          recent_activity: 0,
          popularity_score: 0,
          tags: [],
          learning_objectives_count: 0,
          created_at: null,
          updated_at: null,
          exams: new Set<number>(),
        };
        byTopic.set(topicId, entry);
      }
      entry.question_count++;
      const diff = (row.difficulty || "").toLowerCase();
      if (diff === "easy" || diff === "medium" || diff === "hard") {
        entry.difficulty_distribution[diff]++;
      }
      if (row.exam_id) entry.exams.add(Number(row.exam_id));
      if (row.created_at) {
        const created = Date.parse(row.created_at);
        if (Number.isFinite(created) && created >= recentCutoff) entry.recent_activity++;
      }
    }

    const topics = Array.from(byTopic.values())
      .map(({ exams, ...entry }) => ({
        ...entry,
        exam_usage_count: exams.size,
        popularity_score: entry.question_count,
      }))
      .sort((a, b) => b.question_count - a.question_count || a.topic_name.localeCompare(b.topic_name))
      .slice(0, limit);

    return Response.json({ success: true, data: topics });
  } catch (e: any) {
    const status = e?.status === 401 || e?.status === 403 ? e.status : 502;
    return Response.json({ success: false, message: e?.message || "Failed to compute topic analytics" }, { status });
  }
}

/**
 * GET /admin/questions/topic/{topicId}?page=&per_page=&difficulty=&sort_by=&sort_order=
 */
export async function handleAdminTopicQuestions(request: Request, topicId: number, backendUrl: string, authHeader: string | null): Promise<Response> {
  try {
    const params = new URL(request.url).searchParams;
    const page = Math.max(1, Number(params.get("page") || 1) || 1);
    const perPage = Math.max(1, Math.min(100, Number(params.get("per_page") || 20) || 20));
    const difficulty = (params.get("difficulty") || "").trim().toLowerCase();
    const sortOrder = (params.get("sort_order") || "desc").toLowerCase() === "asc" ? "asc" : "desc";
    const state = await getSnapshotForRequest(backendUrl, authHeader);

    let rows = (state.snapshot?.rows || []).filter((row) =>
      topicId === 0 ? !row.topic_id : Number(row.topic_id) === topicId
    );
    if (difficulty && difficulty !== "all") {
      rows = rows.filter((row) => (row.difficulty || "").toLowerCase() === difficulty);
    }
    rows.sort((a, b) => {
      const ta = a.created_at ? Date.parse(a.created_at) : NaN;
      const tb = b.created_at ? Date.parse(b.created_at) : NaN;
      if (Number.isFinite(ta) && Number.isFinite(tb) && ta !== tb) {
        return sortOrder === "asc" ? ta - tb : tb - ta;
      }
      return sortOrder === "asc" ? a.id - b.id : b.id - a.id;
    });

    const total = rows.length;
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    const currentPage = Math.min(page, totalPages);
    const start = (currentPage - 1) * perPage;
    const data = rows.slice(start, start + perPage).map((row) => ({
      id: row.id,
      question_text: row.question || "",
      question_type: row.question_type ?? "",
      difficulty: row.difficulty ?? null,
      points: 1,
      status: row.approved === true ? "approved" : row.approved === false ? "pending" : undefined,
      topic: row.topic_id ? { id: row.topic_id, topic_name: row.topic || `Topic ${row.topic_id}` } : null,
    }));

    const pagination = {
      current_page: currentPage,
      per_page: perPage,
      total,
      total_pages: totalPages,
      has_next: currentPage < totalPages,
      has_prev: currentPage > 1,
    };
    return Response.json({ success: true, data, pagination, meta: { pagination } });
  } catch (e: any) {
    const status = e?.status === 401 || e?.status === 403 ? e.status : 502;
    return Response.json({ success: false, message: e?.message || "Failed to compute topic questions" }, { status });
  }
}
