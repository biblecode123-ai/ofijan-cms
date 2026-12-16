/**
 * Department question-bank import (server side of /admin/departments import).
 *
 * The deployed Ofijan API exposes question CRUD (POST/PUT/DELETE /questions)
 * and the curriculum read endpoints, but no bulk question-import endpoint, so
 * the import pipeline lives in the CMS and every write goes through the real
 * backend with the admin's own bearer token.
 *
 * Verified backend contract (2019api.ofijan.com/api/v1):
 *   GET  /courses?department_id=      courses of a department
 *   GET  /chapters/course/{courseId}  chapters of a course
 *   GET  /topics/chapter/{chapterId}  topics of a chapter
 *   GET  /subtopics/topic/{topicId}   subtopics of a topic
 *   GET  /questions/topic/{topicId}   existing questions of a topic
 *   POST /questions                   create (backend derives course/chapter from topic)
 *   PUT  /questions/{id}              update
 *   DELETE /questions/{id}            delete (import rollback)
 */

export const STRATEGIES = ["create_only", "update_existing", "upsert"] as const;
export type ImportStrategy = (typeof STRATEGIES)[number];

const RAW_BASE = (
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "https://2019api.ofijan.com/api"
).replace(/\/+$/, "");
const V1_BASE = RAW_BASE.endsWith("/v1") ? RAW_BASE : `${RAW_BASE}/v1`;

const MAX_QUESTIONS = 5000;
const DIFFICULTIES = ["easy", "medium", "hard"] as const;

/* ---------------------------- transport ---------------------------- */

class BackendError extends Error {
  status: number;
  body: unknown;
  constructor(message: string, status: number, body: unknown = null) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

async function backend(path: string, token: string, init: RequestInit = {}): Promise<any> {
  const res = await fetch(`${V1_BASE}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers || {}),
    },
    cache: "no-store",
  });

  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  if (!res.ok) {
    const message =
      json?.message ||
      (json?.errors ? Object.values(json.errors).flat()[0] : null) ||
      `Backend request failed (${res.status}) for ${path}`;
    throw new BackendError(String(message), res.status, json);
  }

  return json;
}

function rowsOf(json: any): any[] {
  if (Array.isArray(json?.data)) return json.data;
  if (Array.isArray(json?.data?.data)) return json.data.data;
  if (Array.isArray(json)) return json;
  return [];
}

/* ------------------------ curriculum index ------------------------- */

export interface CurriculumNode {
  id: number;
  name: string;
  code?: string | null;
  parentId?: number | null;
}

class CurriculumIndex {
  private courses: CurriculumNode[] | null = null;
  private chapters = new Map<number, CurriculumNode[]>();
  private topics = new Map<number, CurriculumNode[]>();
  private subtopics = new Map<number, CurriculumNode[]>();

  constructor(private token: string, public departmentId: number) {}

  async getCourses(): Promise<CurriculumNode[]> {
    if (this.courses) return this.courses;

    const collected: any[] = [];
    const perPage = 200;
    for (let page = 1; page <= 50; page++) {
      const json = await backend(
        `/courses?department_id=${this.departmentId}&per_page=${perPage}&page=${page}`,
        this.token
      );
      const rows = rowsOf(json);
      collected.push(...rows);
      const total = Number(json?.meta?.total ?? json?.total ?? NaN);
      if (rows.length < perPage) break;
      if (Number.isFinite(total) && collected.length >= total) break;
    }

    this.courses = collected
      .filter((c) => c && c.id != null)
      .map((c) => ({
        id: Number(c.id),
        name: String(c.name ?? c.course_name ?? ""),
        code: c.code ? String(c.code) : null,
        parentId: c.department_id != null ? Number(c.department_id) : this.departmentId,
      }));
    return this.courses;
  }

  async getChapters(courseId: number): Promise<CurriculumNode[]> {
    const cached = this.chapters.get(courseId);
    if (cached) return cached;
    const json = await backend(`/chapters/course/${courseId}`, this.token);
    const nodes = rowsOf(json)
      .filter((c) => c && c.id != null)
      .map((c) => ({
        id: Number(c.id),
        name: String(c.name ?? c.chapter_name ?? c.title ?? ""),
        parentId: courseId,
      }));
    this.chapters.set(courseId, nodes);
    return nodes;
  }

  async getTopics(chapterId: number): Promise<CurriculumNode[]> {
    const cached = this.topics.get(chapterId);
    if (cached) return cached;
    const json = await backend(`/topics/chapter/${chapterId}`, this.token);
    const nodes = rowsOf(json)
      .filter((t) => t && t.id != null)
      .map((t) => ({
        id: Number(t.id),
        name: String(t.topic_name ?? t.name ?? t.title ?? ""),
        parentId: chapterId,
      }));
    this.topics.set(chapterId, nodes);
    return nodes;
  }

  async getSubtopics(topicId: number): Promise<CurriculumNode[]> {
    const cached = this.subtopics.get(topicId);
    if (cached) return cached;
    const json = await backend(`/subtopics/topic/${topicId}`, this.token);
    const nodes = rowsOf(json)
      .filter((s) => s && s.id != null)
      .map((s) => ({
        id: Number(s.id),
        name: String(s.subtopic_name ?? s.title ?? s.name ?? ""),
        parentId: topicId,
      }));
    this.subtopics.set(topicId, nodes);
    return nodes;
  }
}

/* --------------------------- normalisation ------------------------- */

const norm = (value: unknown): string =>
  String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

function asId(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return Math.trunc(value);
  if (typeof value === "string" && /^\d+$/.test(value.trim())) return Number(value.trim());
  return null;
}

interface MappingHints {
  departmentId: number | null;
  departmentName: string | null;
  courseId: number | null;
  courseName: string | null;
  courseCode: string | null;
  chapterId: number | null;
  chapterName: string | null;
  topicId: number | null;
  topicName: string | null;
  subtopicId: number | null;
  subtopicName: string | null;
}

function nested(raw: any, key: string): any {
  const value = raw?.[key];
  return value && typeof value === "object" && !Array.isArray(value) ? value : null;
}

function readMapping(raw: any): MappingHints {
  const course = nested(raw, "course");
  const chapter = nested(raw, "chapter");
  const topic = nested(raw, "topic");
  const subtopic = nested(raw, "subtopic") ?? nested(raw, "sub_topic");
  const department = nested(raw, "department");

  const pickName = (container: any, direct: any, keys: string[]): string | null => {
    if (container) {
      for (const key of keys) {
        if (container[key] != null && String(container[key]).trim() !== "") {
          return String(container[key]).trim();
        }
      }
      return null;
    }
    if (typeof direct === "string" && direct.trim() !== "" && !/^\d+$/.test(direct.trim())) {
      return direct.trim();
    }
    return null;
  };

  return {
    departmentId: asId(raw?.department_id) ?? asId(department?.id),
    departmentName:
      (typeof raw?.department === "string" ? raw.department.trim() : null) ??
      (department?.name ? String(department.name).trim() : null) ??
      (raw?.department_name ? String(raw.department_name).trim() : null),
    courseId: asId(raw?.course_id) ?? asId(course?.id) ?? asId(raw?.course) ?? asId(raw?.courseId),
    courseName:
      pickName(course, raw?.course_name ?? raw?.course, ["name", "course_name", "title"]) ??
      (raw?.course_name ? String(raw.course_name).trim() : null),
    courseCode:
      (course?.code ? String(course.code).trim() : null) ??
      (raw?.course_code ? String(raw.course_code).trim() : null),
    chapterId:
      asId(raw?.chapter_id) ?? asId(chapter?.id) ?? asId(raw?.chapter) ?? asId(raw?.chapterId),
    chapterName:
      pickName(chapter, raw?.chapter_name ?? raw?.chapter, ["name", "chapter_name", "title"]) ??
      (raw?.chapter_name ? String(raw.chapter_name).trim() : null),
    topicId: asId(raw?.topic_id) ?? asId(topic?.id) ?? asId(raw?.topic) ?? asId(raw?.topicId),
    topicName:
      pickName(topic, raw?.topic_name ?? raw?.topic, ["topic_name", "name", "title"]) ??
      (raw?.topic_name ? String(raw.topic_name).trim() : null),
    subtopicId:
      asId(raw?.subtopic_id) ??
      asId(raw?.sub_topic_id) ??
      asId(subtopic?.id) ??
      asId(raw?.subtopic) ??
      asId(raw?.sub_topic),
    subtopicName:
      pickName(subtopic, raw?.subtopic_name ?? raw?.subtopic, [
        "subtopic_name",
        "sub_topic_name",
        "title",
        "name",
      ]) ??
      (raw?.subtopic_name ? String(raw.subtopic_name).trim() : null),
  };
}

export interface NormalizedOption {
  option_text: string;
  is_correct: boolean;
  order: number;
}

export interface NormalizedQuestion {
  index: number;
  questionText: string;
  questionType: string;
  difficulty: string;
  explanation: string;
  options: NormalizedOption[];
  hints: MappingHints;
  courseLabel: string | null;
  chapterLabel: string | null;
  topicLabel: string | null;
  subtopicLabel: string | null;
}

interface FieldIssue {
  question_number: number;
  field: string;
  message: string;
  course: string | null;
  chapter: string | null;
  topic: string | null;
}

function extractQuestions(document: any): any[] {
  if (Array.isArray(document)) return document;
  if (Array.isArray(document?.questions)) return document.questions;
  if (Array.isArray(document?.data)) return document.data;
  if (Array.isArray(document?.data?.questions)) return document.data.questions;
  if (Array.isArray(document?.exams)) {
    return document.exams.flatMap((exam: any) =>
      Array.isArray(exam?.questions) ? exam.questions : []
    );
  }
  if (Array.isArray(document?.curriculum)) {
    return document.curriculum.flatMap((course: any) =>
      (course?.chapters ?? []).flatMap((chapter: any) =>
        (chapter?.topics ?? []).flatMap((topic: any) =>
          (topic?.subtopics?.length ? topic.subtopics : [topic]).flatMap((sub: any) =>
            Array.isArray(sub?.questions) ? sub.questions : []
          )
        )
      )
    );
  }
  if (document?.question_text || document?.question) return [document];
  return [];
}

const LETTERS = "abcdefghij";

function normalizeOptions(raw: any): { options: NormalizedOption[]; issues: string[] } {
  const issues: string[] = [];
  const rawOptions = raw?.options ?? raw?.choices;
  const correctHint =
    raw?.correct_answer ?? raw?.correct_option ?? raw?.correctAnswer ?? raw?.answer ?? null;

  const markFromHint = (text: string, position: number): boolean => {
    if (correctHint == null) return false;
    const hint = String(correctHint).trim();
    if (asId(hint) === position || asId(hint) === position + 1) return true;
    if (norm(hint) === norm(text)) return true;
    if (/^[a-j]$/i.test(hint)) return LETTERS[position] === hint.toLowerCase();
    return false;
  };

  let options: NormalizedOption[] = [];

  if (Array.isArray(rawOptions)) {
    options = rawOptions.map((option: any, position: number) => {
      if (typeof option === "string" || typeof option === "number") {
        const text = String(option).trim();
        return { option_text: text, is_correct: markFromHint(text, position), order: position };
      }
      const text = String(
        option?.option_text ?? option?.text ?? option?.option ?? option?.label ?? ""
      ).trim();
      const explicit =
        option?.is_correct === true ||
        option?.isCorrect === true ||
        option?.correct === true ||
        norm(option?.is_correct) === "true";
      return {
        option_text: text,
        is_correct: explicit || markFromHint(text, position),
        order: Number.isFinite(Number(option?.order)) ? Number(option.order) : position,
      };
    });
  } else if (rawOptions && typeof rawOptions === "object") {
    options = Object.entries(rawOptions).map(([key, value], position) => {
      const text = String(value ?? "").trim();
      return {
        option_text: text,
        is_correct: (correctHint != null && norm(correctHint) === norm(key)) || markFromHint(text, position),
        order: position,
      };
    });
  } else {
    for (const key of ["option_a", "option_b", "option_c", "option_d", "option_e"]) {
      if (raw?.[key] != null && String(raw[key]).trim() !== "") {
        const text = String(raw[key]).trim();
        options.push({ option_text: text, is_correct: markFromHint(text, options.length), order: options.length });
      }
    }
  }

  const cleaned = options.filter((o) => o.option_text !== "");
  if (cleaned.length !== options.length) issues.push("One or more options are empty.");

  const seen = new Set<string>();
  for (const option of cleaned) {
    const key = norm(option.option_text);
    if (seen.has(key)) issues.push(`Duplicate option text: "${option.option_text}".`);
    seen.add(key);
  }

  return { options: cleaned, issues };
}

function normalizeDifficulty(value: unknown): string {
  const raw = norm(value);
  if (raw === "moderate" || raw === "medium" || raw === "intermediate") return "medium";
  if (raw === "hard" || raw === "difficult" || raw === "advanced") return "hard";
  if (raw === "easy" || raw === "beginner" || raw === "simple") return "easy";
  return raw;
}

function normalizeQuestion(raw: any, index: number): NormalizedQuestion {
  const questionText = String(
    raw?.question_text ?? raw?.questionText ?? raw?.text ?? raw?.question ?? ""
  ).trim();
  const hints = readMapping(raw);
  const { options } = normalizeOptions(raw);

  let questionType = norm(raw?.question_type ?? raw?.type ?? raw?.questionType ?? "");
  if (!questionType) questionType = options.length > 0 ? "multiple_choice" : "open_ended";

  return {
    index,
    questionText,
    questionType,
    difficulty: normalizeDifficulty(raw?.difficulty ?? raw?.level),
    explanation: String(
      raw?.explanation ?? raw?.answer_explanation ?? raw?.rationale ?? raw?.solution ?? ""
    ).trim(),
    options,
    hints,
    courseLabel: hints.courseName ?? hints.courseCode ?? (hints.courseId ? `#${hints.courseId}` : null),
    chapterLabel: hints.chapterName ?? (hints.chapterId ? `#${hints.chapterId}` : null),
    topicLabel: hints.topicName ?? (hints.topicId ? `#${hints.topicId}` : null),
    subtopicLabel: hints.subtopicName ?? (hints.subtopicId ? `#${hints.subtopicId}` : null),
  };
}

/* ---------------------- curriculum resolution ---------------------- */

interface ResolvedQuestion {
  question: NormalizedQuestion;
  course: CurriculumNode;
  chapter: CurriculumNode;
  topic: CurriculumNode;
  subtopic: CurriculumNode | null;
}

function findBy(
  nodes: CurriculumNode[],
  id: number | null,
  name: string | null,
  code: string | null = null
): CurriculumNode | null {
  if (id != null) {
    const byId = nodes.find((node) => node.id === id);
    if (byId) return byId;
  }
  if (code) {
    const byCode = nodes.find((node) => node.code && norm(node.code) === norm(code));
    if (byCode) return byCode;
  }
  if (name) {
    const byName = nodes.find((node) => norm(node.name) === norm(name));
    if (byName) return byName;
  }
  return null;
}

async function resolveMapping(
  question: NormalizedQuestion,
  index: CurriculumIndex,
  departmentName: string | null,
  issues: FieldIssue[]
): Promise<ResolvedQuestion | null> {
  const { hints } = question;
  let ok = true;

  const pushIssue = (field: string, message: string) => {
    ok = false;
    issues.push({
      question_number: question.index + 1,
      field,
      message,
      course: question.courseLabel,
      chapter: question.chapterLabel,
      topic: question.topicLabel,
    });
  };

  if (hints.departmentId != null && hints.departmentId !== index.departmentId) {
    pushIssue(
      "department",
      `Question belongs to department ID ${hints.departmentId}, but the selected department is ID ${index.departmentId}.`
    );
  }
  if (hints.departmentName && departmentName && norm(hints.departmentName) !== norm(departmentName)) {
    pushIssue(
      "department",
      `Question belongs to "${hints.departmentName}", but the selected department is "${departmentName}".`
    );
  }

  if (!hints.courseId && !hints.courseName && !hints.courseCode) {
    pushIssue("course", "Course is not specified.");
  }

  const courses = await index.getCourses();
  const course = findBy(courses, hints.courseId, hints.courseName, hints.courseCode);
  if (!course) {
    if (hints.courseId || hints.courseName || hints.courseCode) {
      pushIssue(
        "course",
        `Course "${question.courseLabel ?? ""}" could not be resolved in the selected department.`
      );
    }
    return null;
  }

  if (!hints.chapterId && !hints.chapterName) {
    pushIssue("chapter", "Chapter is not specified.");
    return null;
  }

  const chapters = await index.getChapters(course.id);
  const chapter = findBy(chapters, hints.chapterId, hints.chapterName);
  if (!chapter) {
    pushIssue(
      "chapter",
      `Chapter "${question.chapterLabel ?? ""}" could not be resolved under course "${course.name}".`
    );
    return null;
  }

  if (!hints.topicId && !hints.topicName) {
    pushIssue("topic", "Topic is not specified.");
    return null;
  }

  const topics = await index.getTopics(chapter.id);
  const topic = findBy(topics, hints.topicId, hints.topicName);
  if (!topic) {
    pushIssue(
      "topic",
      `Topic "${question.topicLabel ?? ""}" could not be resolved under chapter "${chapter.name}".`
    );
    return null;
  }

  let subtopic: CurriculumNode | null = null;
  if (hints.subtopicId != null || hints.subtopicName) {
    const subtopics = await index.getSubtopics(topic.id);
    subtopic = findBy(subtopics, hints.subtopicId, hints.subtopicName);
    if (!subtopic) {
      pushIssue(
        "subtopic",
        `Subtopic "${question.subtopicLabel ?? ""}" could not be resolved under topic "${topic.name}".`
      );
      return null;
    }
  }

  return ok ? { question, course, chapter, topic, subtopic } : null;
}

/**
 * Deterministic question identity: normalised question text scoped to the
 * resolved topic. The backend has no unique constraint and its topic question
 * list does not always include options, so text within the topic is the
 * identity applied to both existing and incoming rows.
 */
function identityFor(topicId: number, text: string): string {
  return `${topicId}::${norm(text).replace(/[^a-z0-9 ]/g, "")}`;
}

/* -------------------------- validation report ---------------------- */

export interface QuestionBankReport {
  department_id: number;
  department_name: string | null;
  total: number;
  valid: number;
  invalid: number;
  duplicates: number;
  existing_questions: number;
  new_questions: number;
  mapping: {
    department: number;
    course: number;
    chapter: number;
    topic: number;
    subtopic: number;
  };
  errors: Array<{
    question_number: number;
    field: string;
    message: string;
    course: string | null;
    chapter: string | null;
    topic: string | null;
  }>;
  warnings: string[];
  strategy: ImportStrategy;
  source: string;
}

export interface ValidationContext {
  token: string;
  departmentId: number;
  departmentName: string | null;
  strategy: ImportStrategy;
}

interface ValidatedQuestion extends ResolvedQuestion {
  identity: string;
  existingId: number | null;
}

interface PlanResult {
  report: QuestionBankReport;
  prepared: ValidatedQuestion[];
}

export function normalizeStrategy(value: unknown): ImportStrategy {
  const raw = norm(value).replace(/[-\s]/g, "_");
  if (raw === "update_existing" || raw === "update") return "update_existing";
  if (raw === "upsert") return "upsert";
  return "create_only";
}

export async function buildQuestionBankPlan(
  document: any,
  ctx: ValidationContext
): Promise<PlanResult> {
  const rawQuestions = extractQuestions(document);
  const errors: QuestionBankReport["errors"] = [];
  const warnings: string[] = [];

  if (rawQuestions.length === 0) {
    throw new BackendError(
      'No questions were found in the document. Expected a JSON array of questions or an object with a "questions" array.',
      422
    );
  }
  if (rawQuestions.length > MAX_QUESTIONS) {
    throw new BackendError(
      `The document contains ${rawQuestions.length} questions, above the ${MAX_QUESTIONS} question limit.`,
      413
    );
  }

  const index = new CurriculumIndex(ctx.token, ctx.departmentId);
  const prepared: ValidatedQuestion[] = [];
  const seen = new Set<string>();
  const topicQuestions = new Map<number, Map<string, number>>();
  let duplicates = 0;
  let existingCount = 0;
  let mappingCourse = 0;
  let mappingChapter = 0;
  let mappingTopic = 0;
  let mappingSubtopic = 0;
  let missingSubtopic = 0;

  const existingForTopic = async (topicId: number) => {
    const cached = topicQuestions.get(topicId);
    if (cached) return cached;
    const json = await backend(`/questions/topic/${topicId}`, ctx.token);
    const map = new Map<string, number>();
    for (const row of rowsOf(json)) {
      const text = row?.question_text ?? row?.question ?? row?.text ?? "";
      if (row?.id != null && String(text).trim() !== "") {
        map.set(identityFor(topicId, String(text)), Number(row.id));
      }
    }
    topicQuestions.set(topicId, map);
    return map;
  };

  for (let i = 0; i < rawQuestions.length; i++) {
    const question = normalizeQuestion(rawQuestions[i] ?? {}, i);

    let contentOk = true;
    const fail = (field: string, message: string) => {
      contentOk = false;
      errors.push({
        question_number: i + 1,
        field,
        message,
        course: question.courseLabel,
        chapter: question.chapterLabel,
        topic: question.topicLabel,
      });
    };

    if (!question.questionText) fail("question_text", "Question text is required.");
    if (!question.explanation) fail("explanation", "Explanation is required.");
    if (!DIFFICULTIES.includes(question.difficulty as any)) {
      fail(
        "difficulty",
        `Difficulty must be one of ${DIFFICULTIES.join(", ")} (received "${question.difficulty || "none"}").`
      );
    }

    const choiceLike =
      question.questionType.includes("choice") ||
      question.questionType.includes("true") ||
      question.questionType.includes("multi");
    if (choiceLike) {
      if (question.options.length < 2) {
        fail("options", "At least two options are required for a choice question.");
      }
      const correct = question.options.filter((o) => o.is_correct).length;
      if (correct === 0) fail("correct_answer", "No correct option is marked.");
      if (correct > 1) fail("correct_answer", `${correct} options are marked correct; exactly one is required.`);
    }

    const optionIssues = normalizeOptions(rawQuestions[i] ?? {}).issues;
    for (const message of optionIssues) fail("options", message);

    const mappingIssues: FieldIssue[] = [];
    let resolved: ResolvedQuestion | null = null;
    try {
      resolved = await resolveMapping(question, index, ctx.departmentName, mappingIssues);
    } catch (error: any) {
      throw new BackendError(
        `Could not load the curriculum from the backend: ${error?.message || "unknown error"}`,
        error?.status ?? 502,
        error?.body ?? null
      );
    }

    for (const issue of mappingIssues) errors.push(issue);
    if (mappingIssues.some((issue) => issue.field === "subtopic")) missingSubtopic++;

    if (resolved) {
      mappingCourse++;
      mappingChapter++;
      mappingTopic++;
      if (resolved.subtopic) mappingSubtopic++;
    }

    if (!resolved || !contentOk) continue;

    const identity = identityFor(resolved.topic.id, question.questionText);
    const existingMap = await existingForTopic(resolved.topic.id);
    const existingId = existingMap.get(identity) ?? null;

    if (seen.has(identity)) {
      duplicates++;
      continue;
    }
    seen.add(identity);
    if (existingId != null) existingCount++;
    prepared.push({ ...resolved, identity, existingId });
  }

  if (missingSubtopic > 0) {
    warnings.push(
      `${missingSubtopic} question(s) named a subtopic that does not exist under the resolved topic.`
    );
  }

  const report: QuestionBankReport = {
    department_id: ctx.departmentId,
    department_name: ctx.departmentName,
    total: rawQuestions.length,
    valid: prepared.length,
    invalid: rawQuestions.length - prepared.length - duplicates,
    duplicates,
    existing_questions: existingCount,
    new_questions: prepared.filter((q) => q.existingId == null).length,
    mapping: {
      department: rawQuestions.length - errors.filter((e) => e.field === "department").length,
      course: mappingCourse,
      chapter: mappingChapter,
      topic: mappingTopic,
      subtopic: mappingSubtopic,
    },
    errors: errors.sort((a, b) => a.question_number - b.question_number),
    warnings,
    strategy: ctx.strategy,
    source: "ofijan-backend",
  };

  return { report, prepared };
}

/* ------------------------------- import ---------------------------- */

export interface QuestionBankImportResult {
  imported: number;
  updated: number;
  skipped: number;
  duplicates: number;
  failed: number;
  rolled_back: number;
  strategy: ImportStrategy;
  department_id: number;
  total: number;
  errors: Array<{ question_number: number; message: string }>;
  created_ids: number[];
}

function toPayload(entry: ValidatedQuestion) {
  return {
    question_text: entry.question.questionText,
    question_type: entry.question.questionType,
    explanation: entry.question.explanation,
    difficulty: entry.question.difficulty,
    points: 1,
    status: "published",
    topic_id: entry.topic.id,
    sub_topic_id: entry.subtopic?.id ?? null,
    options: entry.question.options.map((option, index) => ({
      option_text: option.option_text,
      is_correct: option.is_correct,
      order: index,
    })),
  };
}

export async function runQuestionBankImport(
  document: any,
  ctx: ValidationContext
): Promise<QuestionBankImportResult> {
  const { prepared, report } = await buildQuestionBankPlan(document, ctx);

  const result: QuestionBankImportResult = {
    imported: 0,
    updated: 0,
    skipped: 0,
    duplicates: report.duplicates,
    failed: 0,
    rolled_back: 0,
    strategy: ctx.strategy,
    department_id: ctx.departmentId,
    total: report.total,
    errors: [],
    created_ids: [],
  };

  if (report.invalid > 0) {
    result.failed = report.invalid;
    result.errors = report.errors.map((error) => ({
      question_number: error.question_number,
      message: error.message,
    }));
    const rejection: any = new BackendError(
      `The import was rejected: ${report.invalid} question(s) failed validation. Nothing was saved.`,
      422,
      { report: result }
    );
    rejection.importResult = result;
    throw rejection;
  }

  result.skipped += report.duplicates;
  const created: number[] = [];

  try {
    for (const entry of prepared) {
      if (entry.existingId != null) {
        if (ctx.strategy === "create_only") {
          result.skipped++;
          continue;
        }
        await backend(`/questions/${entry.existingId}`, ctx.token, {
          method: "PUT",
          body: JSON.stringify(toPayload(entry)),
        });
        result.updated++;
        continue;
      }

      const json = await backend("/questions", ctx.token, {
        method: "POST",
        body: JSON.stringify(toPayload(entry)),
      });
      const id = Number(json?.data?.id ?? json?.id);
      if (!Number.isFinite(id) || id <= 0) {
        throw new BackendError(
          `The backend did not return an ID for question #${entry.question.index + 1}.`,
          502
        );
      }
      created.push(id);
      result.imported++;
    }
  } catch (error: any) {
    result.failed += 1;
    result.errors.push({
      question_number: 0,
      message: error?.message || "The backend rejected the import.",
    });

    for (const id of [...created].reverse()) {
      try {
        await backend(`/questions/${id}`, ctx.token, { method: "DELETE" });
        result.rolled_back++;
      } catch {
        /* continue: the summary reports how many were removed */
      }
    }
    result.imported = 0;
    result.created_ids = [];

    const failure: any = new BackendError(
      `The import failed and was rolled back: ${error?.message || "unknown backend error"}. ${
        result.rolled_back
      } of ${created.length} created question(s) were removed.`,
      error?.status && error.status >= 400 && error.status < 500 ? error.status : 500,
      { report: result }
    );
    failure.importResult = result;
    throw failure;
  }

  result.created_ids = created;
  return result;
}

export function backendStatusOf(error: unknown): number {
  return error instanceof BackendError ? error.status : 500;
}

export function importResultOf(error: any): QuestionBankImportResult | null {
  return error?.importResult ?? null;
}
