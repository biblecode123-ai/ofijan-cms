/**
 * Local handlers for /admin/question-mapping endpoints.
 *
 * The Laravel backend does not implement these routes. This module exports a
 * department's real curriculum (from /api/curriculum/*) and questions (from the
 * question-quality snapshot), checks a filled mapping file, applies only the
 * four curriculum IDs through PUT /questions/{id}, records batches in a temp
 * JSON file, and can undo a batch.
 */
import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import { getQualityRowsForReview, qualityRowBelongsToDepartment } from "@/lib/question-quality";

interface MappingIds {
  course_id: number | null;
  chapter_id: number | null;
  topic_id: number | null;
  sub_topic_id: number | null;
}

type RowStatus = "will_update" | "unchanged" | "skipped" | "error";

interface MappingRow {
  row: number;
  question_id: number | null;
  status: RowStatus;
  message: string | null;
  current?: MappingIds;
  new?: MappingIds;
  confidence?: string | null;
  note?: string | null;
}

interface MappingSummary {
  total: number;
  will_update: number;
  unchanged: number;
  skipped: number;
  errors: number;
  updated?: number;
}

interface MappingReport {
  ok: boolean;
  message?: string | null;
  file_name?: string | null;
  file_errors: string[];
  summary: MappingSummary | null;
  rows: MappingRow[];
  rows_truncated: boolean;
  batch_id?: number | null;
}

interface StoredChange {
  question_id: number;
  before: MappingIds;
  after: MappingIds;
}

interface MappingBatch {
  id: number;
  department_id: number;
  source: string;
  file_name: string | null;
  status: "applied" | "reverted" | "partially_reverted";
  total_rows: number;
  updated_count: number;
  unchanged_count: number;
  skipped_count: number;
  error_count: number;
  created_at: string;
  reverted_at: string | null;
  changes?: StoredChange[];
}

interface MappingStore {
  nextBatchId: number;
  batches: MappingBatch[];
}

const STORE_FILE = path.join(os.tmpdir(), "ofijan-question-mapping-store.json");
let storeCache: MappingStore | null = null;

function loadStore(): MappingStore {
  if (storeCache) return storeCache;
  try {
    if (fs.existsSync(STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_FILE, "utf8"));
      if (parsed && Array.isArray(parsed.batches)) {
        storeCache = {
          nextBatchId: Number(parsed.nextBatchId) || 1,
          batches: parsed.batches,
        };
        return storeCache;
      }
    }
  } catch {
    // ignore corrupt store
  }
  storeCache = { nextBatchId: 1, batches: [] };
  return storeCache;
}

function saveStore(): void {
  try {
    fs.writeFileSync(STORE_FILE, JSON.stringify(loadStore()));
  } catch {
    // persistence is optional
  }
}

function serializeBatch(batch: MappingBatch) {
  const { changes, ...rest } = batch;
  void changes;
  return rest;
}

function backendHeaders(authHeader: string | null): Record<string, string> {
  const headers: Record<string, string> = { Accept: "application/json", "X-Requested-With": "XMLHttpRequest" };
  if (authHeader) headers.Authorization = authHeader;
  return headers;
}

function backendBase(backendUrl: string): string {
  return backendUrl.replace(/\/api\/?$/, "").replace(/\/+$/, "");
}

function backendV1(backendUrl: string): string {
  return `${backendBase(backendUrl)}/api/v1`;
}

function backendCurriculum(backendUrl: string): string {
  return `${backendBase(backendUrl)}/api/curriculum`;
}

function idOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function sameIds(a: MappingIds, b: MappingIds): boolean {
  return (
    a.course_id === b.course_id &&
    a.chapter_id === b.chapter_id &&
    a.topic_id === b.topic_id &&
    a.sub_topic_id === b.sub_topic_id
  );
}

function idsFromRow(row: any): MappingIds {
  return {
    course_id: idOrNull(row?.course_id),
    chapter_id: idOrNull(row?.chapter_id),
    topic_id: idOrNull(row?.topic_id),
    sub_topic_id: idOrNull(row?.sub_topic_id),
  };
}

// ── Curriculum loading ─────────────────────────────────────────────────────

interface CurriculumCourse {
  course_id: number;
  code: string | null;
  name: string;
  chapters: Array<{
    chapter_id: number;
    name: string;
    topics: Array<{
      topic_id: number;
      name: string;
      sub_topics: Array<{ sub_topic_id: number; name: string }>;
    }>;
  }>;
}

interface DepartmentCurriculum {
  department: { id: number; name: string };
  courses: CurriculumCourse[];
  courseIds: Set<number>;
  chapterCourse: Map<number, number>;
  topicChapter: Map<number, number>;
  subtopicTopic: Map<number, number>;
  counts: { courses: number; chapters: number; topics: number; sub_topics: number };
}

const CURRICULUM_TTL = 5 * 60 * 1000;
const curriculumCache = new Map<number, { at: number; data: DepartmentCurriculum }>();

async function fetchJsonList(url: string, authHeader: string | null): Promise<any[]> {
  const res = await fetch(url, { headers: backendHeaders(authHeader), cache: "no-store" });
  if (!res.ok) throw new Error(`Curriculum API returned ${res.status}`);
  const json = await res.json().catch(() => null);
  const data = json?.data ?? json;
  return Array.isArray(data) ? data : [];
}

async function fetchDepartmentCourses(
  backendUrl: string,
  authHeader: string | null,
  departmentId: number
): Promise<any[]> {
  const all: any[] = [];
  let page = 1;
  let lastPage = 1;
  do {
    const res = await fetch(
      `${backendCurriculum(backendUrl)}/courses?department_id=${departmentId}&per_page=200&page=${page}`,
      { headers: backendHeaders(authHeader), cache: "no-store" }
    );
    if (!res.ok) throw new Error(`Curriculum API returned ${res.status}`);
    const json = await res.json().catch(() => null);
    const data = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
    all.push(...data);
    lastPage = Number(json?.last_page ?? json?.meta?.pagination?.total_pages ?? 1) || 1;
    page++;
  } while (page <= lastPage && page <= 50);
  return all;
}

async function getDepartmentName(backendUrl: string, authHeader: string | null, departmentId: number): Promise<string> {
  try {
    const res = await fetch(`${backendV1(backendUrl)}/departments/${departmentId}`, {
      headers: backendHeaders(authHeader),
      cache: "no-store",
    });
    if (res.ok) {
      const json = await res.json().catch(() => null);
      const d = json?.data || json;
      if (d?.name) return String(d.name);
    }
  } catch {
    // keep fallback name
  }
  return `Department ${departmentId}`;
}

async function getDepartmentCurriculum(
  backendUrl: string,
  authHeader: string | null,
  departmentId: number
): Promise<DepartmentCurriculum> {
  const cached = curriculumCache.get(departmentId);
  if (cached && Date.now() - cached.at < CURRICULUM_TTL) return cached.data;

  const [departmentName, rawCourses, rawChapters, rawTopics, rawSubtopics] = await Promise.all([
    getDepartmentName(backendUrl, authHeader, departmentId),
    fetchDepartmentCourses(backendUrl, authHeader, departmentId),
    fetchJsonList(`${backendCurriculum(backendUrl)}/chapters`, authHeader),
    fetchJsonList(`${backendCurriculum(backendUrl)}/topics`, authHeader),
    fetchJsonList(`${backendCurriculum(backendUrl)}/subtopics`, authHeader),
  ]);

  const courseIds = new Set<number>();
  const courseById = new Map<number, any>();
  for (const c of rawCourses) {
    const id = idOrNull(c?.id);
    if (!id) continue;
    courseIds.add(id);
    courseById.set(id, c);
  }

  const courseMap = new Map<number, CurriculumCourse>();
  for (const id of courseIds) {
    const c = courseById.get(id);
    courseMap.set(id, {
      course_id: id,
      code: c?.code != null ? String(c.code) : null,
      name: String(c?.name ?? c?.title ?? `Course ${id}`),
      chapters: [],
    });
  }

  const chapterCourse = new Map<number, number>();
  const chapterMap = new Map<number, { chapter_id: number; name: string; topics: CurriculumCourse["chapters"][number]["topics"] }>();
  for (const ch of rawChapters) {
    const id = idOrNull(ch?.id);
    const courseId = idOrNull(ch?.course_id);
    if (!id || !courseId || !courseIds.has(courseId)) continue;
    chapterCourse.set(id, courseId);
    chapterMap.set(id, {
      chapter_id: id,
      name: String(ch?.name ?? ch?.title ?? `Chapter ${id}`),
      topics: [],
    });
  }

  const topicChapter = new Map<number, number>();
  const topicMap = new Map<number, { topic_id: number; name: string; sub_topics: Array<{ sub_topic_id: number; name: string }> }>();
  for (const tp of rawTopics) {
    const id = idOrNull(tp?.id);
    const chapterId = idOrNull(tp?.chapter_id);
    if (!id || !chapterId || !chapterMap.has(chapterId)) continue;
    topicChapter.set(id, chapterId);
    topicMap.set(id, {
      topic_id: id,
      name: String(tp?.topic_name ?? tp?.name ?? tp?.title ?? `Topic ${id}`),
      sub_topics: [],
    });
  }

  const subtopicTopic = new Map<number, number>();
  for (const st of rawSubtopics) {
    const id = idOrNull(st?.id);
    const topicId = idOrNull(st?.topic_id);
    if (!id || !topicId || !topicMap.has(topicId)) continue;
    subtopicTopic.set(id, topicId);
    topicMap.get(topicId)!.sub_topics.push({
      sub_topic_id: id,
      name: String(st?.title ?? st?.name ?? `Sub-topic ${id}`),
    });
  }

  for (const topic of topicMap.values()) {
    const chapterId = topicChapter.get(topic.topic_id);
    if (chapterId) chapterMap.get(chapterId)?.topics.push(topic);
  }
  for (const chapter of chapterMap.values()) {
    const courseId = chapterCourse.get(chapter.chapter_id);
    if (courseId) courseMap.get(courseId)?.chapters.push(chapter);
  }

  const data: DepartmentCurriculum = {
    department: { id: departmentId, name: departmentName },
    courses: Array.from(courseMap.values()),
    courseIds,
    chapterCourse,
    topicChapter,
    subtopicTopic,
    counts: {
      courses: courseMap.size,
      chapters: chapterMap.size,
      topics: topicMap.size,
      sub_topics: subtopicTopic.size,
    },
  };
  curriculumCache.set(departmentId, { at: Date.now(), data });
  return data;
}

// ── Uploaded file parsing ──────────────────────────────────────────────────

interface ParsedMappingUpload {
  fileName: string | null;
  doc: any;
  error: string | null;
}

async function parseMappingUpload(request: Request): Promise<ParsedMappingUpload> {
  try {
    const form = await request.formData();
    const file = (form.get("file") || form.get("json_file")) as File | string | null;
    if (!file || typeof file === "string") {
      return { fileName: null, doc: null, error: "No file was uploaded." };
    }
    const fileName = (file as File).name || "mapping.json";
    const text = Buffer.from(await (file as File).arrayBuffer()).toString("utf8");
    try {
      return { fileName, doc: JSON.parse(text), error: null };
    } catch {
      return { fileName, doc: null, error: "The uploaded file is not valid JSON." };
    }
  } catch (e: any) {
    return { fileName: null, doc: null, error: e?.message || "Could not read the uploaded file." };
  }
}

// ── Mapping validation ─────────────────────────────────────────────────────

interface MappingUpdate {
  row: number;
  question_id: number;
  current: MappingIds;
  next: MappingIds;
}

interface MappingAnalysis {
  report: MappingReport;
  rows: MappingRow[];
  updates: MappingUpdate[];
}

function parseIdValue(value: unknown): { ok: boolean; value: number | null } {
  if (value === null || value === undefined || value === "") return { ok: true, value: null };
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0 || !Number.isInteger(n)) return { ok: false, value: null };
  return { ok: true, value: n };
}

function extractMapping(question: any): { present: boolean; raw: Record<string, any> } {
  if (question?.mapping && typeof question.mapping === "object" && !Array.isArray(question.mapping)) {
    return { present: true, raw: question.mapping };
  }
  const raw: Record<string, any> = {};
  let present = false;
  for (const key of ["course_id", "chapter_id", "topic_id", "sub_topic_id", "subtopic_id"]) {
    if (question && Object.prototype.hasOwnProperty.call(question, key)) {
      present = true;
      raw[key] = question[key];
    }
  }
  return { present, raw };
}

function resolveMapping(
  raw: Record<string, any>,
  curriculum: DepartmentCurriculum
): { ok: true; ids: MappingIds } | { ok: false; message: string } {
  const course = parseIdValue(raw.course_id);
  const chapter = parseIdValue(raw.chapter_id);
  const topic = parseIdValue(raw.topic_id);
  const subTopic = parseIdValue(
    Object.prototype.hasOwnProperty.call(raw, "sub_topic_id") ? raw.sub_topic_id : raw.subtopic_id
  );
  if (!course.ok || !chapter.ok || !topic.ok || !subTopic.ok) {
    return { ok: false, message: "Curriculum IDs must be positive whole numbers." };
  }

  let courseId = course.value;
  let chapterId = chapter.value;
  let topicId = topic.value;
  const subTopicId = subTopic.value;

  if (subTopicId !== null) {
    const derivedTopic = curriculum.subtopicTopic.get(subTopicId);
    if (!derivedTopic) return { ok: false, message: `Sub-topic ${subTopicId} is not in this department.` };
    if (topicId !== null && topicId !== derivedTopic) {
      return { ok: false, message: `Topic ${topicId} does not match sub-topic ${subTopicId}.` };
    }
    topicId = derivedTopic;
  }

  if (topicId !== null) {
    const derivedChapter = curriculum.topicChapter.get(topicId);
    if (!derivedChapter) return { ok: false, message: `Topic ${topicId} is not in this department.` };
    if (chapterId !== null && chapterId !== derivedChapter) {
      return { ok: false, message: `Chapter ${chapterId} does not match topic ${topicId}.` };
    }
    chapterId = derivedChapter;
  }

  if (chapterId !== null) {
    const derivedCourse = curriculum.chapterCourse.get(chapterId);
    if (!derivedCourse) return { ok: false, message: `Chapter ${chapterId} is not in this department.` };
    if (courseId !== null && courseId !== derivedCourse) {
      return { ok: false, message: `Course ${courseId} does not match chapter ${chapterId}.` };
    }
    courseId = derivedCourse;
  }

  if (courseId !== null && !curriculum.courseIds.has(courseId)) {
    return { ok: false, message: `Course ${courseId} is not in this department.` };
  }

  return {
    ok: true,
    ids: {
      course_id: courseId,
      chapter_id: chapterId,
      topic_id: topicId,
      sub_topic_id: subTopicId,
    },
  };
}

async function analyzeMappingFile(
  doc: any,
  departmentId: number,
  fileName: string | null,
  backendUrl: string,
  authHeader: string | null
): Promise<MappingAnalysis> {
  const fileErrors: string[] = [];
  const fileDept = doc?.department_id ?? doc?.department?.id ?? doc?.data?.department_id ?? doc?.data?.department?.id;
  if (fileDept !== null && fileDept !== undefined && Number(fileDept) !== departmentId) {
    fileErrors.push(`This file is for department ${Number(fileDept)}, not department ${departmentId}.`);
  }

  let questionsInput: any[] | null = null;
  if (Array.isArray(doc)) questionsInput = doc;
  else if (Array.isArray(doc?.questions)) questionsInput = doc.questions;
  else if (Array.isArray(doc?.mappings)) questionsInput = doc.mappings;
  else if (Array.isArray(doc?.items)) questionsInput = doc.items;
  else if (Array.isArray(doc?.data)) questionsInput = doc.data;
  else if (Array.isArray(doc?.data?.questions)) questionsInput = doc.data.questions;
  else if (Array.isArray(doc?.data?.items)) questionsInput = doc.data.items;
  else if (Array.isArray(doc?.rows)) questionsInput = doc.rows;
  else if (Array.isArray(doc?.exam_questions)) questionsInput = doc.exam_questions;
  else if (Array.isArray(doc?.exams)) {
    questionsInput = doc.exams.flatMap((ex: any) => (Array.isArray(ex?.questions) ? ex.questions : []));
  }
  else if (Array.isArray(doc?.data?.exams)) {
    questionsInput = doc.data.exams.flatMap((ex: any) => (Array.isArray(ex?.questions) ? ex.questions : []));
  }
  else if (Array.isArray(doc?.curriculum)) {
    questionsInput = doc.curriculum.flatMap((course: any) =>
      (course?.chapters ?? []).flatMap((chapter: any) =>
        (chapter?.topics ?? []).flatMap((topic: any) =>
          (topic?.subtopics?.length ? topic.subtopics : [topic]).flatMap((sub: any) =>
            Array.isArray(sub?.questions) ? sub.questions : []
          )
        )
      )
    );
    if (!questionsInput || questionsInput.length === 0) {
      questionsInput = doc.curriculum.flatMap((course: any) => [
        ...(Array.isArray(course?.questions) ? course.questions : []),
        ...(course?.chapters ?? []).flatMap((chapter: any) => [
          ...(Array.isArray(chapter?.questions) ? chapter.questions : []),
          ...(chapter?.topics ?? []).flatMap((topic: any) => [
            ...(Array.isArray(topic?.questions) ? topic.questions : []),
            ...(topic?.subtopics ?? []).flatMap((sub: any) => (Array.isArray(sub?.questions) ? sub.questions : [])),
          ]),
        ]),
      ]);
    }
  }
  else if (Array.isArray(doc?.data?.curriculum)) {
    questionsInput = doc.data.curriculum.flatMap((course: any) =>
      (course?.chapters ?? []).flatMap((chapter: any) =>
        (chapter?.topics ?? []).flatMap((topic: any) =>
          (topic?.subtopics?.length ? topic.subtopics : [topic]).flatMap((sub: any) =>
            Array.isArray(sub?.questions) ? sub.questions : []
          )
        )
      )
    );
  }
  else if (Array.isArray(doc?.courses)) {
    questionsInput = doc.courses.flatMap((course: any) =>
      (course?.chapters ?? []).flatMap((chapter: any) =>
        (chapter?.topics ?? []).flatMap((topic: any) =>
          (topic?.subtopics?.length ? topic.subtopics : [topic]).flatMap((sub: any) =>
            Array.isArray(sub?.questions) ? sub.questions : []
          )
        )
      )
    );
  }
  else if (Array.isArray(doc?.data?.courses)) {
    questionsInput = doc.data.courses.flatMap((course: any) =>
      (course?.chapters ?? []).flatMap((chapter: any) =>
        (chapter?.topics ?? []).flatMap((topic: any) =>
          (topic?.subtopics?.length ? topic.subtopics : [topic]).flatMap((sub: any) =>
            Array.isArray(sub?.questions) ? sub.questions : []
          )
        )
      )
    );
  }
  else fileErrors.push("The file has no questions array.");

  const emptyReport = (errors: string[]): MappingAnalysis => ({
    report: {
      ok: false,
      file_name: fileName,
      file_errors: errors,
      summary: null,
      rows: [],
      rows_truncated: false,
      batch_id: null,
    },
    rows: [],
    updates: [],
  });
  if (fileErrors.length > 0 || !questionsInput) return emptyReport(fileErrors);

  const [curriculum, qualityRows] = await Promise.all([
    getDepartmentCurriculum(backendUrl, authHeader, departmentId),
    getQualityRowsForReview(backendUrl, authHeader),
  ]);
  const deptRows = qualityRows.filter((r) => qualityRowBelongsToDepartment(r, departmentId));
  const rowsById = new Map<number, any>();
  for (const row of deptRows) rowsById.set(Number(row.id), row);

  const allRows: MappingRow[] = [];
  const updates: MappingUpdate[] = [];
  let willUpdate = 0;
  let unchanged = 0;
  let skipped = 0;
  let errors = 0;

  for (let i = 0; i < questionsInput.length; i++) {
    const q = questionsInput[i];
    const rowNumber = i + 1;
    const questionId = idOrNull(q?.question_id ?? q?.id ?? q?.question?.id);
    const confidence =
      q?.confidence !== undefined && q?.confidence !== null
        ? String(q.confidence)
        : q?.mapping?.confidence !== undefined && q?.mapping?.confidence !== null
          ? String(q.mapping.confidence)
          : null;
    const note = typeof q?.note === "string" ? q.note : typeof q?.mapping?.note === "string" ? q.mapping.note : null;

    if (!questionId) {
      errors++;
      allRows.push({ row: rowNumber, question_id: null, status: "error", message: "Missing question id.", confidence, note });
      continue;
    }
    const sourceRow = rowsById.get(questionId);
    if (!sourceRow) {
      errors++;
      allRows.push({
        row: rowNumber,
        question_id: questionId,
        status: "error",
        message: "Question not found in this department.",
        confidence,
        note,
      });
      continue;
    }

    const current = idsFromRow(sourceRow);
    const mapping = extractMapping(q);
    if (!mapping.present) {
      skipped++;
      allRows.push({
        row: rowNumber,
        question_id: questionId,
        status: "skipped",
        message: "No mapping given.",
        current,
        confidence,
        note,
      });
      continue;
    }

    const resolved = resolveMapping(mapping.raw, curriculum);
    if (!resolved.ok) {
      errors++;
      allRows.push({
        row: rowNumber,
        question_id: questionId,
        status: "error",
        message: resolved.message,
        current,
        confidence,
        note,
      });
      continue;
    }

    const next = resolved.ids;
    if (sameIds(current, next)) {
      unchanged++;
      allRows.push({
        row: rowNumber,
        question_id: questionId,
        status: "unchanged",
        message: "Already mapped this way.",
        current,
        new: next,
        confidence,
        note,
      });
      continue;
    }

    willUpdate++;
    allRows.push({
      row: rowNumber,
      question_id: questionId,
      status: "will_update",
      message: null,
      current,
      new: next,
      confidence,
      note,
    });
    updates.push({ row: rowNumber, question_id: questionId, current, next });
  }

  const sorted = allRows
    .slice()
    .sort((a, b) => Number(b.status === "error") - Number(a.status === "error") || a.row - b.row);
  const rowsTruncated = sorted.length > 500;
  const summary: MappingSummary = {
    total: allRows.length,
    will_update: willUpdate,
    unchanged,
    skipped,
    errors,
  };
  return {
    report: {
      ok: true,
      file_name: fileName,
      file_errors: [],
      summary,
      rows: sorted.slice(0, 500),
      rows_truncated: rowsTruncated,
      batch_id: null,
    },
    rows: allRows,
    updates,
  };
}

// ── Question API calls ─────────────────────────────────────────────────────

async function putQuestionMapping(
  backendUrl: string,
  authHeader: string | null,
  questionId: number,
  ids: MappingIds
): Promise<string | null> {
  try {
    const res = await fetch(`${backendV1(backendUrl)}/questions/${questionId}`, {
      method: "PUT",
      headers: {
        ...backendHeaders(authHeader),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        course_id: ids.course_id,
        chapter_id: ids.chapter_id,
        topic_id: ids.topic_id,
        sub_topic_id: ids.sub_topic_id,
      }),
      cache: "no-store",
    });
    if (res.ok) return null;
    const json = await res.json().catch(() => null);
    if (res.status === 404) return "The question no longer exists.";
    if (res.status === 401 || res.status === 403) return "You do not have permission to update this question.";
    const fieldErrors = json?.errors && typeof json.errors === "object"
      ? Object.values(json.errors as Record<string, unknown>).flat().filter(Boolean).join(" ")
      : "";
    const detail = String(fieldErrors || json?.message || json?.error || "").trim();
    return `The question API rejected the change (${res.status})${detail ? `: ${detail}` : ""}`.slice(0, 300);
  } catch (e: any) {
    return `Could not reach the question API: ${e?.message || "network error"}`.slice(0, 300);
  }
}

async function getQuestionIds(
  backendUrl: string,
  authHeader: string | null,
  questionId: number
): Promise<MappingIds | null> {
  try {
    const res = await fetch(`${backendV1(backendUrl)}/questions/${questionId}`, {
      headers: backendHeaders(authHeader),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = await res.json().catch(() => null);
    const q = json?.data || json;
    if (!q) return null;
    return idsFromRow(q);
  } catch {
    return null;
  }
}

function applyIdsToSnapshotRow(row: any, ids: MappingIds): void {
  if (!row) return;
  row.course_id = ids.course_id;
  row.chapter_id = ids.chapter_id;
  row.topic_id = ids.topic_id;
  row.sub_topic_id = ids.sub_topic_id;
}

// ── Request handler ────────────────────────────────────────────────────────

export async function handleQuestionMappingRequest(
  request: Request,
  backendUrl: string,
  authHeader: string | null,
  normalizedPath: string
): Promise<Response> {
  const url = new URL(request.url);
  const method = request.method.toUpperCase();
  const pathOnly = normalizedPath.replace(/\/+$/, "");

  try {
    // ── Batches list ──────────────────────────────────────────────────────
    if (method === "GET" && pathOnly === "/admin/question-mapping/batches") {
      const departmentId = idOrNull(url.searchParams.get("department_id"));
      let batches = loadStore().batches.slice().sort((a, b) => b.id - a.id);
      if (departmentId) batches = batches.filter((b) => b.department_id === departmentId);
      return Response.json({ success: true, data: batches.map(serializeBatch) });
    }

    // ── Export department curriculum + questions ──────────────────────────
    const exportMatch = pathOnly.match(/^\/admin\/question-mapping\/departments\/(\d+)\/export$/);
    if (method === "GET" && exportMatch) {
      const departmentId = Number(exportMatch[1]);
      const [curriculum, qualityRows] = await Promise.all([
        getDepartmentCurriculum(backendUrl, authHeader, departmentId),
        getQualityRowsForReview(backendUrl, authHeader),
      ]);
      const rows = qualityRows.filter((r) => Number(r.department_id) === departmentId);
      const questions = rows.map((row) => {
        const current = idsFromRow(row);
        return {
          question_id: row.id,
          question_text: row.question,
          question_type: row.question_type ?? null,
          difficulty: row.difficulty ?? null,
          current,
          mapping: { ...current },
          confidence: null,
          note: null,
        };
      });
      return Response.json({
        success: true,
        data: {
          department: curriculum.department,
          generated_at: new Date().toISOString(),
          curriculum: curriculum.courses,
          questions,
          totals: {
            courses: curriculum.counts.courses,
            chapters: curriculum.counts.chapters,
            topics: curriculum.counts.topics,
            sub_topics: curriculum.counts.sub_topics,
            questions: questions.length,
            questions_without_topic: rows.filter((r) => !r.topic_id).length,
          },
        },
      });
    }

    // ── Validate a mapped file (dry run) ──────────────────────────────────
    const validateMatch = pathOnly.match(/^\/admin\/question-mapping\/departments\/(\d+)\/validate$/);
    if (method === "POST" && validateMatch) {
      const departmentId = Number(validateMatch[1]);
      const upload = await parseMappingUpload(request);
      if (upload.error) {
        return Response.json({
          success: true,
          data: {
            ok: false,
            file_name: upload.fileName,
            file_errors: [upload.error],
            summary: null,
            rows: [],
            rows_truncated: false,
            batch_id: null,
          },
        });
      }
      const analysis = await analyzeMappingFile(upload.doc, departmentId, upload.fileName, backendUrl, authHeader);
      return Response.json({ success: true, data: analysis.report });
    }

    // ── Apply a mapped file ───────────────────────────────────────────────
    const applyMatch = pathOnly.match(/^\/admin\/question-mapping\/departments\/(\d+)\/apply$/);
    if (method === "POST" && applyMatch) {
      const departmentId = Number(applyMatch[1]);
      const upload = await parseMappingUpload(request);
      if (upload.error) {
        return Response.json({ success: false, message: upload.error }, { status: 422 });
      }
      const analysis = await analyzeMappingFile(upload.doc, departmentId, upload.fileName, backendUrl, authHeader);
      if (!analysis.report.ok || !analysis.report.summary) {
        return Response.json(
          { success: false, message: analysis.report.file_errors[0] || "The mapped file could not be applied." },
          { status: 422 }
        );
      }

      const qualityRows = await getQualityRowsForReview(backendUrl, authHeader);
      const snapshotById = new Map<number, any>();
      for (const row of qualityRows) snapshotById.set(Number(row.id), row);

      const rowsByNumber = new Map<number, MappingRow>();
      for (const r of analysis.rows) rowsByNumber.set(r.row, r);
      const changes: StoredChange[] = [];
      let updated = 0;
      let applyErrors = 0;

      for (const update of analysis.updates) {
        const error = await putQuestionMapping(backendUrl, authHeader, update.question_id, update.next);
        const row = rowsByNumber.get(update.row);
        if (error) {
          applyErrors++;
          if (row) {
            row.status = "error";
            row.message = error;
          }
        } else {
          updated++;
          changes.push({ question_id: update.question_id, before: update.current, after: update.next });
          applyIdsToSnapshotRow(snapshotById.get(update.question_id), update.next);
        }
      }

      const summary: MappingSummary = {
        ...analysis.report.summary,
        errors: analysis.report.summary.errors + applyErrors,
        updated,
      };
      const store = loadStore();
      const batch: MappingBatch = {
        id: store.nextBatchId++,
        department_id: departmentId,
        source: "api",
        file_name: upload.fileName,
        status: "applied",
        total_rows: summary.total,
        updated_count: updated,
        unchanged_count: summary.unchanged,
        skipped_count: summary.skipped,
        error_count: summary.errors,
        created_at: new Date().toISOString(),
        reverted_at: null,
        changes,
      };
      store.batches.push(batch);
      saveStore();

      const sorted = analysis.rows
        .slice()
        .sort((a, b) => Number(b.status === "error") - Number(a.status === "error") || a.row - b.row);
      return Response.json({
        success: true,
        data: {
          ...analysis.report,
          summary,
          rows: sorted.slice(0, 500),
          rows_truncated: sorted.length > 500,
          batch_id: batch.id,
        },
      });
    }

    // ── Revert an applied batch ───────────────────────────────────────────
    const revertMatch = pathOnly.match(/^\/admin\/question-mapping\/batches\/(\d+)\/revert$/);
    if (method === "POST" && revertMatch) {
      const batch = loadStore().batches.find((b) => b.id === Number(revertMatch[1]));
      if (!batch) return Response.json({ success: false, message: "Batch not found." }, { status: 404 });
      if (batch.status !== "applied") {
        return Response.json({ success: true, ok: true, reverted: 0, conflicts: [], already: batch.updated_count });
      }

      const qualityRows = await getQualityRowsForReview(backendUrl, authHeader);
      const snapshotById = new Map<number, any>();
      for (const row of qualityRows) snapshotById.set(Number(row.id), row);

      const conflicts: number[] = [];
      let reverted = 0;
      let already = 0;
      for (const change of batch.changes || []) {
        const current = await getQuestionIds(backendUrl, authHeader, change.question_id);
        if (!current) {
          conflicts.push(change.question_id);
          continue;
        }
        if (sameIds(current, change.before)) {
          already++;
          continue;
        }
        if (!sameIds(current, change.after)) {
          conflicts.push(change.question_id);
          continue;
        }
        const error = await putQuestionMapping(backendUrl, authHeader, change.question_id, change.before);
        if (error) {
          conflicts.push(change.question_id);
          continue;
        }
        reverted++;
        applyIdsToSnapshotRow(snapshotById.get(change.question_id), change.before);
      }

      batch.status = conflicts.length > 0 ? "partially_reverted" : "reverted";
      batch.reverted_at = new Date().toISOString();
      saveStore();
      return Response.json({ success: true, ok: true, reverted, conflicts, already });
    }

    return Response.json(
      { success: false, message: `Question mapping endpoint not found: ${method} ${pathOnly}` },
      { status: 404 }
    );
  } catch (e: any) {
    return Response.json(
      { success: false, message: e?.message || "Question mapping request failed." },
      { status: 500 }
    );
  }
}
