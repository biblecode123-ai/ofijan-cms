/**
 * Local handlers for /admin/question-review endpoints.
 *
 * The Laravel backend does not implement these routes yet. This module keeps
 * batches in a small JSON file in the OS temp folder and builds export
 * summaries/packages from the cached question-quality snapshot.
 */
import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import zlib from "node:zlib";
import { getQualityRowsForReview, questionBelongsToDepartment } from "@/lib/question-quality";

type BatchStatus = "in_review" | "completed" | "cancelled";
type ItemStatus = "pending" | "approved" | "rejected" | "skipped" | "flagged" | "invalid";
type Decision = "approve" | "reject" | "skip" | "flag";

interface ReviewItem {
  id: number;
  batch_id: number;
  question_id: number;
  action: "update" | "flag" | "keep";
  status: ItemStatus;
  revision_id: number | null;
  is_stale: boolean;
  changed_fields: string[] | null;
  places: Array<{ course_id: number | null; chapter_id: number | null; topic_id: number | null; sub_topic_id: number | null; role: string; confidence?: number | null }> | null;
  quality_flags: string[] | null;
  confidence: number | null;
  note: string | null;
  errors: string[] | null;
  warnings: string[] | null;
  review_note: string | null;
  reviewed_at: string | null;
  question?: { preview: string; type: string } | null;
  proposed?: Record<string, any> | null;
  current?: Record<string, any> | null;
}

interface ReviewBatch {
  id: number;
  department_id: number;
  department?: { id: number; name: string } | null;
  batch_code: string;
  file_name: string | null;
  status: BatchStatus;
  created_at: string;
  completed_at: string | null;
  items: ReviewItem[];
}

interface StoreData {
  nextBatchId: number;
  nextItemId: number;
  batches: ReviewBatch[];
}

const STORE_FILE = path.join(os.tmpdir(), "ofijan-question-review-store.json");

let storeCache: StoreData | null = null;

function loadStore(): StoreData {
  if (storeCache) return storeCache;
  try {
    if (fs.existsSync(STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_FILE, "utf8"));
      if (parsed && Array.isArray(parsed.batches)) {
        storeCache = {
          nextBatchId: Number(parsed.nextBatchId) || 1,
          nextItemId: Number(parsed.nextItemId) || 1,
          batches: parsed.batches,
        };
        return storeCache;
      }
    }
  } catch {
    // ignore corrupt store
  }
  storeCache = { nextBatchId: 1, nextItemId: 1, batches: [] };
  return storeCache;
}

function saveStore(): void {
  try {
    fs.writeFileSync(STORE_FILE, JSON.stringify(loadStore()));
  } catch {
    // persistence is optional
  }
}

function batchCounters(batch: ReviewBatch) {
  const items = batch.items || [];
  const count = (status: ItemStatus) => items.filter((i) => i.status === status).length;
  const actions: Record<string, number> = {};
  for (const i of items) actions[i.action] = (actions[i.action] || 0) + 1;
  return {
    total_items: items.length,
    unchanged_items: items.filter((i) => i.action === "keep").length,
    error_items: items.filter((i) => (i.errors?.length || 0) > 0).length,
    warning_items: items.filter((i) => (i.warnings?.length || 0) > 0).length,
    stale_items: items.filter((i) => i.is_stale).length,
    pending_items: count("pending"),
    approved_items: count("approved"),
    rejected_items: count("rejected"),
    skipped_items: count("skipped"),
    flagged_items: count("flagged"),
    actions,
  };
}

function refreshBatchStatus(batch: ReviewBatch): void {
  if (batch.status === "cancelled") return;
  const c = batchCounters(batch);
  const open = c.pending_items + c.flagged_items + batch.items.filter((i) => i.status === "invalid").length;
  if (batch.items.length > 0 && open === 0) {
    batch.status = "completed";
    batch.completed_at = batch.completed_at || new Date().toISOString();
  } else {
    batch.status = "in_review";
  }
}

function serializeBatch(batch: ReviewBatch) {
  const c = batchCounters(batch);
  return {
    id: batch.id,
    department_id: batch.department_id,
    department: batch.department || null,
    batch_code: batch.batch_code,
    file_name: batch.file_name,
    status: batch.status,
    created_at: batch.created_at,
    completed_at: batch.completed_at,
    ...c,
  };
}

function serializeItem(item: ReviewItem) {
  const { proposed, current, ...rest } = item;
  return rest;
}

function paginate<T>(list: T[], page: number, perPage: number) {
  const total = list.length;
  const lastPage = Math.max(1, Math.ceil(total / perPage));
  const start = (page - 1) * perPage;
  return {
    data: list.slice(start, start + perPage),
    current_page: page,
    last_page: lastPage,
    per_page: perPage,
    total,
  };
}

function backendHeaders(authHeader: string | null): Record<string, string> {
  const headers: Record<string, string> = { Accept: "application/json", "X-Requested-With": "XMLHttpRequest" };
  if (authHeader) headers.Authorization = authHeader;
  return headers;
}

function backendV1(backendUrl: string): string {
  return `${backendUrl.replace(/\/api\/?$/, "")}/api/v1`;
}

const PLACE_KEYS = ["course_id", "chapter_id", "topic_id", "sub_topic_id"] as const;

function truthy(value: unknown): boolean {
  return value === true || value === 1 || value === "1" || value === "true";
}

function normalizeProposedOptions(options: unknown): any[] | null {
  if (!Array.isArray(options)) return null;
  return options.map((option: any) => {
    if (typeof option === "string") return { option_text: option, is_correct: false };
    const normalized: Record<string, any> = {
      option_text: String(option?.option_text ?? option?.text ?? option?.label ?? ""),
      is_correct: truthy(option?.is_correct ?? option?.isCorrect),
    };
    if (option?.id !== undefined && option?.id !== null) normalized.id = option.id;
    return normalized;
  });
}

/** Build the PUT /questions/{id} body from an item's proposed changes. */
function buildQuestionUpdatePayload(item: ReviewItem): Record<string, any> {
  const proposed = item.proposed;
  if (!proposed || typeof proposed !== "object") return {};
  const payload: Record<string, any> = {};
  for (const [key, value] of Object.entries(proposed)) {
    if (key === "places" || value === undefined) continue;
    payload[key] = key === "options" ? normalizeProposedOptions(value) ?? value : value;
  }
  if (Array.isArray(proposed.places) && proposed.places.length > 0) {
    const place = proposed.places.find((p: any) => p?.role === "primary") || proposed.places[0];
    for (const key of PLACE_KEYS) {
      if (payload[key] === undefined && place && Object.prototype.hasOwnProperty.call(place, key)) {
        payload[key] = place[key];
      }
    }
  }
  return payload;
}

/** Apply the proposed changes through the question API. Returns an error message or null. */
async function applyItemChanges(
  item: ReviewItem,
  backendUrl: string,
  authHeader: string | null
): Promise<string | null> {
  const payload = buildQuestionUpdatePayload(item);
  if (Object.keys(payload).length === 0) return null;
  if (!item.question_id || item.question_id <= 0) return "This item has no question id to update.";
  try {
    const res = await fetch(`${backendV1(backendUrl)}/questions/${item.question_id}`, {
      method: "PUT",
      headers: {
        ...backendHeaders(authHeader),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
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

const departmentNameCache = new Map<number, string>();

async function getDepartmentName(backendUrl: string, authHeader: string | null, departmentId: number): Promise<string> {
  if (departmentNameCache.has(departmentId)) return departmentNameCache.get(departmentId)!;
  let name = `Department ${departmentId}`;
  try {
    const res = await fetch(`${backendV1(backendUrl)}/departments/${departmentId}`, {
      headers: backendHeaders(authHeader),
      cache: "no-store",
    });
    if (res.ok) {
      const json = await res.json().catch(() => null);
      const d = json?.data || json;
      if (d?.name) name = String(d.name);
    }
  } catch {
    // keep fallback name
  }
  departmentNameCache.set(departmentId, name);
  return name;
}

// ── Uploaded file parsing (JSON or stored/deflated ZIP) ────────────────────

function readZipEntries(buf: Buffer): Record<string, Buffer> {
  const entries: Record<string, Buffer> = {};
  let offset = 0;
  while (offset + 30 <= buf.length && buf.readUInt32LE(offset) === 0x04034b50) {
    const method = buf.readUInt16LE(offset + 8);
    const compressedSize = buf.readUInt32LE(offset + 18);
    const nameLen = buf.readUInt16LE(offset + 26);
    const extraLen = buf.readUInt16LE(offset + 28);
    const name = buf.subarray(offset + 30, offset + 30 + nameLen).toString("utf8");
    const dataStart = offset + 30 + nameLen + extraLen;
    const data = buf.subarray(dataStart, dataStart + compressedSize);
    try {
      entries[name] = method === 8 ? zlib.inflateRawSync(data) : Buffer.from(data);
    } catch {
      // skip unreadable entry
    }
    offset = dataStart + compressedSize;
  }
  return entries;
}

interface ParsedUpload {
  fileName: string;
  questions: any[];
  manifest: Record<string, any> | null;
  fileErrors: string[];
  fileWarnings: string[];
}

async function parseUploadedFile(request: Request): Promise<ParsedUpload> {
  const fileErrors: string[] = [];
  const fileWarnings: string[] = [];
  let fileName = "upload.json";
  let questions: any[] = [];
  let manifest: Record<string, any> | null = null;

  try {
    const form = await request.formData();
    const file = (form.get("file") || form.get("json_file")) as File | string | null;
    if (!file || typeof file === "string") {
      return { fileName, questions: [], manifest: null, fileErrors: ["No file was uploaded."], fileWarnings };
    }
    fileName = (file as File).name || fileName;
    const buf = Buffer.from(await (file as File).arrayBuffer());
    const isZip = fileName.toLowerCase().endsWith(".zip") || (buf.length > 1 && buf[0] === 0x50 && buf[1] === 0x4b);

    let questionsJson: any = null;
    if (isZip) {
      const entries = readZipEntries(buf);
      const names = Object.keys(entries);
      const findEntry = (suffix: string) => names.find((n) => n.toLowerCase().endsWith(suffix));
      const manifestName = findEntry("manifest.json");
      const questionsName = findEntry("questions.json");
      if (manifestName) {
        try {
          manifest = JSON.parse(entries[manifestName].toString("utf8"));
        } catch {
          fileErrors.push("manifest.json is not valid JSON.");
        }
      }
      if (questionsName) {
        try {
          questionsJson = JSON.parse(entries[questionsName].toString("utf8"));
        } catch {
          fileErrors.push("questions.json is not valid JSON.");
        }
      } else {
        fileErrors.push("The ZIP file has no questions.json.");
      }
    } else {
      try {
        questionsJson = JSON.parse(buf.toString("utf8"));
      } catch {
        fileErrors.push("The uploaded file is not valid JSON.");
      }
    }

    if (questionsJson) {
      if (Array.isArray(questionsJson)) questions = questionsJson;
      else if (Array.isArray(questionsJson.questions)) {
        questions = questionsJson.questions;
        if (!manifest && questionsJson.manifest && typeof questionsJson.manifest === "object") manifest = questionsJson.manifest;
      } else {
        fileErrors.push("The file has no questions array.");
      }
    }
  } catch (e: any) {
    fileErrors.push(e?.message || "Could not read the uploaded file.");
  }

  if (questions.length === 0 && fileErrors.length === 0) fileErrors.push("The file has no questions.");
  return { fileName, questions, manifest, fileErrors, fileWarnings };
}

const CONTENT_FIELDS = ["question_text", "explanation", "options", "difficulty", "bloom_level", "answer", "knowledge_domain"];
const PLACE_FIELDS = ["course_id", "chapter_id", "topic_id", "sub_topic_id", "places"];

function sameValue(a: any, b: any): boolean {
  if (a === b) return true;
  if (a === null || a === undefined || b === null || b === undefined) return false;
  if (typeof a === "object" || typeof b === "object") return JSON.stringify(a) === JSON.stringify(b);
  return String(a) === String(b);
}

function buildPreviewItems(questions: any[], rowsById: Map<number, any>) {
  return questions.map((q, idx) => {
    const errors: string[] = [];
    const warnings: string[] = [];
    const questionId = Number(q?.id ?? q?.question_id ?? 0);
    if (!questionId) errors.push("Missing question id.");
    const row = questionId ? rowsById.get(questionId) : null;

    const current: Record<string, any> = row
      ? {
          question_text: row.question,
          question_type: row.question_type,
          difficulty: row.difficulty,
          course_id: row.course_id,
          chapter_id: row.chapter_id,
          topic_id: row.topic_id,
          sub_topic_id: row.sub_topic_id,
        }
      : {};

    const proposed: Record<string, any> = {};
    for (const key of [...CONTENT_FIELDS, ...PLACE_FIELDS]) {
      if (q && Object.prototype.hasOwnProperty.call(q, key) && q[key] !== undefined) proposed[key] = q[key];
    }
    if (proposed.question_text !== undefined && !String(proposed.question_text || "").trim()) {
      errors.push("Question text cannot be empty.");
    }

    const changedFields: string[] = [];
    for (const key of Object.keys(proposed)) {
      if (key === "places") {
        if (Array.isArray(proposed.places) && proposed.places.length > 0) changedFields.push("places");
        continue;
      }
      if (!row || !Object.prototype.hasOwnProperty.call(current, key) || !sameValue(current[key], proposed[key])) {
        changedFields.push(key);
      }
    }

    const explicitAction = typeof q?.action === "string" ? q.action.toLowerCase() : "";
    let action: "update" | "flag" | "keep" = "keep";
    if (explicitAction === "flag") action = "flag";
    else if (explicitAction === "keep") action = "keep";
    else if (changedFields.length > 0 || explicitAction === "update") action = "update";

    const places = Array.isArray(q?.places)
      ? q.places
      : proposed.course_id || proposed.chapter_id || proposed.topic_id
        ? [
            {
              course_id: proposed.course_id ?? row?.course_id ?? null,
              chapter_id: proposed.chapter_id ?? row?.chapter_id ?? null,
              topic_id: proposed.topic_id ?? row?.topic_id ?? null,
              sub_topic_id: proposed.sub_topic_id ?? row?.sub_topic_id ?? null,
              role: "primary",
              confidence: q?.confidence ?? null,
            },
          ]
        : [];

    return {
      position: idx,
      question_id: questionId || null,
      action,
      errors,
      warnings,
      is_stale: false,
      changed_fields: changedFields,
      places,
      quality_flags: Array.isArray(q?.quality_flags) ? q.quality_flags : [],
      confidence: q?.confidence ?? null,
      note: q?.note ?? null,
      proposed,
      current,
      question: {
        preview: String(proposed.question_text ?? row?.question ?? "").slice(0, 200),
        type: String(proposed.question_type ?? row?.question_type ?? "multiple_choice"),
      },
    };
  });
}

function previewSummary(items: ReturnType<typeof buildPreviewItems>) {
  const withErrors = items.filter((i) => i.errors.length > 0).length;
  const withWarnings = items.filter((i) => i.warnings.length > 0).length;
  const unchanged = items.filter((i) => i.action === "keep" && i.errors.length === 0).length;
  const toReview = items.filter((i) => i.action !== "keep" || i.errors.length > 0).length;
  const contentChanges = items.filter((i) => i.changed_fields.some((f) => CONTENT_FIELDS.includes(f))).length;
  const placeChanges = items.filter((i) => i.changed_fields.some((f) => PLACE_FIELDS.includes(f))).length;
  const flags = items.filter((i) => i.action === "flag").length;
  return {
    questions_in_file: items.length,
    unchanged,
    to_review: toReview,
    with_errors: withErrors,
    with_warnings: withWarnings,
    stale: 0,
    content_changes: contentChanges,
    place_changes: placeChanges,
    flags,
  };
}

function filterDepartmentRows(rows: any[], departmentId: number, params: URLSearchParams) {
  const courseId = params.get("course_id") ? Number(params.get("course_id")) : null;
  const scope = params.get("scope") || "all";
  return rows.filter((row) => {
    if (!questionBelongsToDepartment(row, departmentId)) return false;
    if (courseId && Number(row.course_id) !== courseId) return false;
    if (scope === "unmapped" && row.topic_id) return false;
    return true;
  });
}

const EXPORT_PAGE_SIZE = 2000;

function buildPackageQuestions(rows: any[]) {
  return rows.map((row) => ({
    id: row.id,
    question_text: row.question,
    question_type: row.question_type,
    difficulty: row.difficulty,
    course_id: row.course_id,
    chapter_id: row.chapter_id,
    topic_id: row.topic_id,
    sub_topic_id: row.sub_topic_id,
    has_answer: row.has_answer,
    explanation_length: row.explanation_length,
  }));
}

function findBatch(id: number): ReviewBatch | undefined {
  return loadStore().batches.find((b) => b.id === id);
}

function findItem(batch: ReviewBatch, itemId: number): ReviewItem | undefined {
  return batch.items.find((i) => i.id === itemId);
}

async function applyDecision(
  batch: ReviewBatch,
  item: ReviewItem,
  decision: Decision,
  note: string | undefined,
  backendUrl: string,
  authHeader: string | null
): Promise<string | null> {
  if (batch.status !== "in_review") return "This batch is not open for review.";
  if (decision === "approve") {
    if ((item.errors?.length || 0) > 0) return "This item has errors and cannot be approved.";
    if (item.is_stale) return "This question changed since export. Approve it one by one.";
    const applyError = await applyItemChanges(item, backendUrl, authHeader);
    if (applyError) return applyError;
    if (item.current) item.current = { ...item.current, ...buildQuestionUpdatePayload(item) };
    item.status = "approved";
  } else if (decision === "reject") {
    item.status = "rejected";
  } else if (decision === "skip") {
    item.status = "skipped";
  } else if (decision === "flag") {
    item.status = "flagged";
  } else {
    return "Unknown decision.";
  }
  item.review_note = note || item.review_note || null;
  item.reviewed_at = new Date().toISOString();
  return null;
}

/**
 * Handle any /admin/question-review request. The backend has no review
 * routes, so unknown paths get a local JSON 404 instead of being proxied.
 */
export async function handleQuestionReviewRequest(
  request: Request,
  backendUrl: string,
  authHeader: string | null,
  normalizedPath: string
): Promise<Response | null> {
  const url = new URL(request.url);
  const method = request.method.toUpperCase();
  const pathOnly = normalizedPath.replace(/\/+$/, "");

  try {
    // ── Batches list ──────────────────────────────────────────────────────
    if (method === "GET" && pathOnly === "/admin/question-review/batches") {
      const params = url.searchParams;
      const departmentId = params.get("department_id") ? Number(params.get("department_id")) : null;
      const status = params.get("status");
      const page = Math.max(1, Number(params.get("page") || 1) || 1);
      const perPage = Math.max(1, Math.min(100, Number(params.get("per_page") || 20) || 20));
      let batches = loadStore().batches.slice().sort((a, b) => b.id - a.id);
      if (departmentId) batches = batches.filter((b) => b.department_id === departmentId);
      if (status) batches = batches.filter((b) => b.status === status);
      const result = paginate(batches.map(serializeBatch), page, perPage);
      return Response.json({ success: true, ...result });
    }

    // ── Export summary ────────────────────────────────────────────────────
    const exportSummaryMatch = pathOnly.match(/^\/admin\/question-review\/departments\/(\d+)\/export\/summary$/);
    if (method === "GET" && exportSummaryMatch) {
      const departmentId = Number(exportSummaryMatch[1]);
      const rows = await getQualityRowsForReview(backendUrl, authHeader);
      const filtered = filterDepartmentRows(rows, departmentId, url.searchParams);
      const departmentName = await getDepartmentName(backendUrl, authHeader, departmentId);
      const questions = filtered.length;
      const pages = Math.ceil(questions / EXPORT_PAGE_SIZE);
      return Response.json({
        success: true,
        data: {
          department: { id: departmentId, name: departmentName },
          questions,
          protected_questions_left_out: 0,
          per_page: EXPORT_PAGE_SIZE,
          pages,
        },
      });
    }

    // ── Export package ────────────────────────────────────────────────────
    const exportMatch = pathOnly.match(/^\/admin\/question-review\/departments\/(\d+)\/export$/);
    if (method === "GET" && exportMatch) {
      const departmentId = Number(exportMatch[1]);
      const params = url.searchParams;
      const rows = await getQualityRowsForReview(backendUrl, authHeader);
      const filtered = filterDepartmentRows(rows, departmentId, params);
      const perPage = Math.max(1, Math.min(EXPORT_PAGE_SIZE, Number(params.get("per_page") || EXPORT_PAGE_SIZE) || EXPORT_PAGE_SIZE));
      const page = Math.max(1, Number(params.get("page") || 1) || 1);
      const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
      const slice = filtered.slice((page - 1) * perPage, page * perPage);
      const departmentName = await getDepartmentName(backendUrl, authHeader, departmentId);
      const now = new Date();
      const batchCode = `QR-D${departmentId}-P${page}-${now.toISOString().slice(0, 10).replace(/-/g, "")}`;
      const doc = {
        manifest: {
          batch_code: batchCode,
          department_id: departmentId,
          department_name: departmentName,
          scope: params.get("scope") || "all",
          include_protected: params.get("include_protected") === "1",
          total_questions: filtered.length,
          page: { number: page, of: totalPages },
          generated_at: now.toISOString(),
        },
        curriculum: { department_id: departmentId, department_name: departmentName },
        questions: buildPackageQuestions(slice),
        instructions:
          "Review each question and return a questions.json file. Keep the id of each question. Add only the fields you suggest to change, plus action (update, flag or keep), confidence and a short note. Do not change the question id.",
      };
      return Response.json({ success: true, data: doc });
    }

    // ── Preview uploaded package ──────────────────────────────────────────
    const previewMatch = pathOnly.match(/^\/admin\/question-review\/departments\/(\d+)\/preview$/);
    if (method === "POST" && previewMatch) {
      const departmentId = Number(previewMatch[1]);
      const parsed = await parseUploadedFile(request);
      const rows = await getQualityRowsForReview(backendUrl, authHeader);
      const rowsById = new Map<number, any>();
      for (const row of rows) rowsById.set(Number(row.id), row);
      const items = buildPreviewItems(parsed.questions, rowsById);
      const preview = {
        file_errors: parsed.fileErrors,
        file_warnings: parsed.fileWarnings,
        summary: parsed.fileErrors.length > 0 ? null : previewSummary(items),
        items: items.map((i) => ({
          position: i.position,
          question_id: i.question_id,
          action: i.action,
          errors: i.errors,
          warnings: i.warnings,
          is_stale: i.is_stale,
          changed_fields: i.changed_fields,
          places: i.places,
          quality_flags: i.quality_flags,
        })),
      };
      void departmentId;
      return Response.json({ success: true, data: preview });
    }

    // ── Import uploaded package as a batch ────────────────────────────────
    const importMatch = pathOnly.match(/^\/admin\/question-review\/departments\/(\d+)\/import$/);
    if (method === "POST" && importMatch) {
      const departmentId = Number(importMatch[1]);
      const parsed = await parseUploadedFile(request);
      if (parsed.fileErrors.length > 0) {
        return Response.json({ success: false, message: parsed.fileErrors[0], errors: parsed.fileErrors }, { status: 422 });
      }
      const rows = await getQualityRowsForReview(backendUrl, authHeader);
      const rowsById = new Map<number, any>();
      for (const row of rows) rowsById.set(Number(row.id), row);
      const previewItems = buildPreviewItems(parsed.questions, rowsById);

      const store = loadStore();
      const signature = previewItems.map((i) => i.question_id).join(",");
      const existing = store.batches.find(
        (b) =>
          b.department_id === departmentId &&
          b.file_name === parsed.fileName &&
          b.items.map((i) => i.question_id).join(",") === signature
      );
      if (existing) {
        return Response.json({
          success: true,
          data: { batch: serializeBatch(existing), created: false, file_warnings: parsed.fileWarnings },
        });
      }

      const departmentName = await getDepartmentName(backendUrl, authHeader, departmentId);
      const now = new Date();
      const batchId = store.nextBatchId++;
      const batchCode = `QR-D${departmentId}-${now.toISOString().slice(0, 10).replace(/-/g, "")}-${String(batchId).padStart(3, "0")}`;
      const items: ReviewItem[] = previewItems.map((p) => {
        const status: ItemStatus = p.errors.length > 0 ? "invalid" : p.action === "flag" ? "flagged" : "pending";
        return {
          id: store.nextItemId++,
          batch_id: batchId,
          question_id: Number(p.question_id || 0),
          action: p.action,
          status,
          revision_id: null,
          is_stale: p.is_stale,
          changed_fields: p.changed_fields,
          places: p.places,
          quality_flags: p.quality_flags,
          confidence: p.confidence,
          note: p.note,
          errors: p.errors,
          warnings: p.warnings,
          review_note: null,
          reviewed_at: null,
          question: p.question,
          proposed: p.proposed,
          current: p.current,
        };
      });
      const batch: ReviewBatch = {
        id: batchId,
        department_id: departmentId,
        department: { id: departmentId, name: departmentName },
        batch_code: batchCode,
        file_name: parsed.fileName,
        status: "in_review",
        created_at: now.toISOString(),
        completed_at: null,
        items,
      };
      refreshBatchStatus(batch);
      store.batches.push(batch);
      saveStore();
      return Response.json({
        success: true,
        data: { batch: serializeBatch(batch), created: true, file_warnings: parsed.fileWarnings },
      });
    }

    // ── Batch detail ──────────────────────────────────────────────────────
    const batchMatch = pathOnly.match(/^\/admin\/question-review\/batches\/(\d+)$/);
    if (method === "GET" && batchMatch) {
      const batch = findBatch(Number(batchMatch[1]));
      if (!batch) return Response.json({ success: false, message: "Batch not found." }, { status: 404 });
      return Response.json({ success: true, data: serializeBatch(batch) });
    }

    // ── Batch items list ──────────────────────────────────────────────────
    const itemsMatch = pathOnly.match(/^\/admin\/question-review\/batches\/(\d+)\/items$/);
    if (method === "GET" && itemsMatch) {
      const batch = findBatch(Number(itemsMatch[1]));
      if (!batch) return Response.json({ success: false, message: "Batch not found." }, { status: 404 });
      const params = url.searchParams;
      const status = params.get("status");
      const action = params.get("action");
      const stale = params.get("stale");
      const withWarnings = params.get("with_warnings");
      const page = Math.max(1, Number(params.get("page") || 1) || 1);
      const perPage = Math.max(1, Math.min(200, Number(params.get("per_page") || 50) || 50));
      let items = batch.items.slice();
      if (status) items = items.filter((i) => i.status === status);
      if (action) items = items.filter((i) => i.action === action);
      if (stale === "1") items = items.filter((i) => i.is_stale);
      if (stale === "0") items = items.filter((i) => !i.is_stale);
      if (withWarnings === "1") items = items.filter((i) => (i.warnings?.length || 0) > 0);
      const result = paginate(items.map(serializeItem), page, perPage);
      return Response.json({ success: true, ...result });
    }

    // ── Batch item detail ─────────────────────────────────────────────────
    const itemMatch = pathOnly.match(/^\/admin\/question-review\/batches\/(\d+)\/items\/(\d+)$/);
    if (method === "GET" && itemMatch) {
      const batch = findBatch(Number(itemMatch[1]));
      if (!batch) return Response.json({ success: false, message: "Batch not found." }, { status: 404 });
      const item = findItem(batch, Number(itemMatch[2]));
      if (!item) return Response.json({ success: false, message: "Item not found." }, { status: 404 });
      const current = item.current || null;
      const proposed = item.proposed || null;
      const currentPlaces = current
        ? [
            {
              course_id: current.course_id ?? null,
              chapter_id: current.chapter_id ?? null,
              topic_id: current.topic_id ?? null,
              sub_topic_id: current.sub_topic_id ?? null,
              role: "primary",
            },
          ]
        : [];
      return Response.json({
        success: true,
        data: {
          item: serializeItem(item),
          current,
          proposed,
          proposed_revision: null,
          changed_fields: item.changed_fields || [],
          changed_since_upload: item.is_stale,
          current_places: currentPlaces,
          proposed_places: item.places || [],
        },
      });
    }

    // ── Decide on items ───────────────────────────────────────────────────
    const decideMatch = pathOnly.match(/^\/admin\/question-review\/batches\/(\d+)\/decide$/);
    if (method === "POST" && decideMatch) {
      const batch = findBatch(Number(decideMatch[1]));
      if (!batch) return Response.json({ success: false, message: "Batch not found." }, { status: 404 });
      const body = await request.json().catch(() => ({}));
      const ids: number[] = Array.isArray(body?.item_ids) ? body.item_ids.map(Number) : [];
      const decision = String(body?.decision || "") as Decision;
      const note = typeof body?.note === "string" ? body.note : undefined;
      let done = 0;
      const refused: Record<string, string> = {};
      for (const id of ids) {
        const item = findItem(batch, id);
        if (!item) {
          refused[String(id)] = "Item not found.";
          continue;
        }
        const error = await applyDecision(batch, item, decision, note, backendUrl, authHeader);
        if (error) refused[String(id)] = error;
        else done++;
      }
      refreshBatchStatus(batch);
      saveStore();
      return Response.json({ success: true, data: { done, refused, batch: serializeBatch(batch) } });
    }

    // ── Approve all eligible ──────────────────────────────────────────────
    const approveAllMatch = pathOnly.match(/^\/admin\/question-review\/batches\/(\d+)\/approve-all$/);
    if (method === "POST" && approveAllMatch) {
      const batch = findBatch(Number(approveAllMatch[1]));
      if (!batch) return Response.json({ success: false, message: "Batch not found." }, { status: 404 });
      let approved = 0;
      let leftForReview = 0;
      const failed: Record<string, string> = {};
      for (const item of batch.items) {
        if (item.status !== "pending") continue;
        if ((item.errors?.length || 0) > 0 || item.is_stale || item.action === "flag") {
          leftForReview++;
          continue;
        }
        const error = await applyDecision(batch, item, "approve", undefined, backendUrl, authHeader);
        if (error) {
          failed[String(item.id)] = error;
          leftForReview++;
        } else approved++;
      }
      refreshBatchStatus(batch);
      saveStore();
      return Response.json({ success: true, data: { approved, left_for_review: leftForReview, failed, batch: serializeBatch(batch) } });
    }

    // ── Cancel batch ──────────────────────────────────────────────────────
    const cancelMatch = pathOnly.match(/^\/admin\/question-review\/batches\/(\d+)\/cancel$/);
    if (method === "POST" && cancelMatch) {
      const batch = findBatch(Number(cancelMatch[1]));
      if (!batch) return Response.json({ success: false, message: "Batch not found." }, { status: 404 });
      for (const item of batch.items) {
        if (["pending", "flagged", "invalid"].includes(item.status)) item.status = "skipped";
      }
      batch.status = "cancelled";
      batch.completed_at = new Date().toISOString();
      saveStore();
      return Response.json({ success: true, data: serializeBatch(batch) });
    }

    return Response.json(
      { success: false, message: `Question review endpoint not found: ${method} ${pathOnly}` },
      { status: 404 }
    );
  } catch (e: any) {
    return Response.json({ success: false, message: e?.message || "Question review request failed." }, { status: 500 });
  }
}
