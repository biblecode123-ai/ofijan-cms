/**
 * Shared checks for the exam JSON import flows:
 * - which exams and questions belong to a department (ownership),
 * - whether curriculum ids in a file belong to the target department,
 * - whether an uploaded question actually differs from the stored one.
 *
 * Backend exports name record ids `database_id`, while CMS exports and older
 * files use `id`; every helper here accepts both.
 */

export function toPositiveId(value: any): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Stored record id from either CMS-style (`id`) or backend-style (`database_id`) JSON. */
export function recordId(record: any): number | null {
  if (!record || typeof record !== "object") return null;
  return toPositiveId(record.id ?? record.database_id);
}

export interface ExamCategoryReference {
  name?: string | null;
  category_name?: string | null;
  slug?: string | null;
}

export interface ExamDepartmentReference {
  name?: string | null;
}

/**
 * Detect a known high-risk taxonomy mismatch before JSON import. NGAT/GAT
 * material must not silently be imported into the Exit Exam category.
 * This is a warning/validation rule only; it never rewrites category IDs.
 */
export function findExamCategoryMismatchWarnings(
  examTitle: string,
  category: ExamCategoryReference | null | undefined,
  department?: ExamDepartmentReference | null,
): string[] {
  const categoryText = [
    category?.name,
    category?.category_name,
    category?.slug,
  ].filter(Boolean).join(" ").toLowerCase();
  const isExitExamCategory = categoryText.includes("exit");
  if (!isExitExamCategory) return [];

  const contentText = `${examTitle || ""} ${department?.name || ""}`.toLowerCase();
  const looksLikeGat = /\\bngat\\b|\\bgat\\b|graduate\\s+admission\\s+test/i.test(contentText);
  if (!looksLikeGat) return [];

  return [
    "This exam appears to be NGAT/GAT content, but the selected category is Exit Exam. Select the GAT category before importing so students see it in the correct preparation area.",
  ];
}

function listOf(value: any): any[] {
  return Array.isArray(value) ? value : [];
}

/** Questions of an exam record, unwrapped from `{ question: {...} }` pivots. */
export function examQuestionRecords(exam: any): any[] {
  return listOf(exam?.questions ?? exam?.exam_questions).map((item: any) => item?.question || item);
}

// ---------------------------------------------------------------------------
// Department ownership snapshot
// ---------------------------------------------------------------------------

export interface DepartmentSnapshot {
  departmentId: number;
  /** Stored exams of the department, keyed by id. */
  exams: Map<number, any>;
  /** Stored questions of the department, keyed by id. */
  questions: Map<number, { question: any; examId: number }>;
}

/**
 * Loads the department's stored exams and questions from the backend export.
 * Returns null when the backend could not be read, so callers can refuse to
 * change anything they cannot verify.
 */
export async function loadDepartmentSnapshot(
  baseApi: string,
  headers: HeadersInit,
  departmentId: number
): Promise<DepartmentSnapshot | null> {
  try {
    const res = await fetch(`${baseApi}/api/v1/admin/exams/export?department_id=${departmentId}`, {
      headers,
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    const exams = Array.isArray(data?.exams) ? data.exams : Array.isArray(data) ? data : null;
    if (!exams) return null;

    const snapshot: DepartmentSnapshot = { departmentId, exams: new Map(), questions: new Map() };
    for (const exam of exams) {
      const examId = recordId(exam);
      if (!examId) continue;
      const examDept = toPositiveId(exam.department_id);
      // Defensive: never treat another department's exam as owned by this one.
      if (examDept !== null && examDept !== departmentId) continue;
      snapshot.exams.set(examId, exam);
      for (const q of examQuestionRecords(exam)) {
        const qId = recordId(q);
        if (qId && !snapshot.questions.has(qId)) snapshot.questions.set(qId, { question: q, examId });
      }
    }
    return snapshot;
  } catch {
    return null;
  }
}

export interface OwnershipProblem {
  kind: "exam" | "question";
  id: number;
  exam_title?: string;
  message: string;
}

/**
 * Lists exams and questions in the file that carry an id but are not stored in
 * the department. Updating them would edit (or move) another department's data.
 */
export function findOwnershipProblems(examsList: any[], snapshot: DepartmentSnapshot): OwnershipProblem[] {
  const problems: OwnershipProblem[] = [];
  for (const exam of examsList) {
    const examId = recordId(exam);
    const title = String(exam?.exam_title || exam?.title || "").trim() || undefined;
    if (examId && !snapshot.exams.has(examId)) {
      problems.push({
        kind: "exam",
        id: examId,
        exam_title: title,
        message: `Exam ${examId}${title ? ` ("${title}")` : ""} is not in this department.`,
      });
    }
    for (const q of examQuestionRecords(exam)) {
      const qId = recordId(q);
      if (qId && !snapshot.questions.has(qId)) {
        problems.push({
          kind: "question",
          id: qId,
          exam_title: title,
          message: `Question ${qId}${title ? ` in "${title}"` : ""} is not in this department.`,
        });
      }
    }
  }
  return problems;
}

// ---------------------------------------------------------------------------
// Curriculum placement
// ---------------------------------------------------------------------------

export interface CurriculumIndex {
  courses: Set<number>;
  chapterCourse: Map<number, number>;
  topicChapter: Map<number, number>;
  subTopicTopic: Map<number, number>;
}

/** Loads the department's curriculum tree (course → chapters → topics → sub-topics). */
export async function loadCurriculumIndex(
  baseApi: string,
  headers: HeadersInit,
  departmentId: number
): Promise<CurriculumIndex | null> {
  try {
    const res = await fetch(`${baseApi}/api/curriculum/tree/${departmentId}`, { headers, cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    const courses = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : null;
    if (!courses) return null;
    return buildCurriculumIndex(courses);
  } catch {
    return null;
  }
}

export function buildCurriculumIndex(courses: any[]): CurriculumIndex {
  const index: CurriculumIndex = {
    courses: new Set(),
    chapterCourse: new Map(),
    topicChapter: new Map(),
    subTopicTopic: new Map(),
  };
  for (const course of listOf(courses)) {
    const courseId = recordId(course);
    if (!courseId) continue;
    index.courses.add(courseId);
    for (const chapter of listOf(course.chapters)) {
      const chapterId = recordId(chapter);
      if (!chapterId) continue;
      index.chapterCourse.set(chapterId, courseId);
      for (const topic of listOf(chapter.topics)) {
        const topicId = recordId(topic);
        if (!topicId) continue;
        index.topicChapter.set(topicId, chapterId);
        for (const sub of listOf(topic.sub_topics ?? topic.subtopics ?? topic.subTopics)) {
          const subId = recordId(sub);
          if (subId) index.subTopicTopic.set(subId, topicId);
        }
      }
    }
  }
  return index;
}

export interface Placement {
  course_id?: number | null;
  chapter_id?: number | null;
  topic_id?: number | null;
  sub_topic_id?: number | null;
}

export function hasPlacement(p: Placement): boolean {
  return Boolean(p.course_id || p.chapter_id || p.topic_id || p.sub_topic_id);
}

/**
 * Returns plain-language problems with a question's curriculum placement:
 * ids that are not in the department, and links that don't fit together
 * (for example a topic that is not inside the given chapter).
 */
export function placementProblems(p: Placement, index: CurriculumIndex): string[] {
  const problems: string[] = [];
  const course = p.course_id || null;
  let chapter = p.chapter_id || null;
  let topic = p.topic_id || null;
  const sub = p.sub_topic_id || null;

  if (course && !index.courses.has(course)) {
    problems.push(`course ${course} is not in this department's curriculum`);
  }

  if (chapter) {
    const chapterCourse = index.chapterCourse.get(chapter);
    if (chapterCourse === undefined) {
      problems.push(`chapter ${chapter} is not in this department's curriculum`);
      chapter = null;
    } else if (course && chapterCourse !== course) {
      problems.push(`chapter ${chapter} does not belong to course ${course}`);
    }
  }

  if (topic) {
    const topicChapter = index.topicChapter.get(topic);
    if (topicChapter === undefined) {
      problems.push(`topic ${topic} is not in this department's curriculum`);
      topic = null;
    } else if (chapter && topicChapter !== chapter) {
      problems.push(`topic ${topic} does not belong to chapter ${chapter}`);
    } else if (!chapter && course && index.chapterCourse.get(topicChapter) !== course) {
      problems.push(`topic ${topic} does not belong to course ${course}`);
    }
  }

  if (sub) {
    const subTopic = index.subTopicTopic.get(sub);
    if (subTopic === undefined) {
      problems.push(`sub-topic ${sub} is not in this department's curriculum`);
    } else if (topic && subTopic !== topic) {
      problems.push(`sub-topic ${sub} does not belong to topic ${topic}`);
    }
  }

  return problems;
}

/**
 * Fills the parents a placement leaves out, from the child up: a sub-topic
 * gives its topic, a topic its chapter, a chapter its course. Never invents
 * a child. Call only on placements with no placementProblems.
 */
export function resolvePlacement(p: Placement, index: CurriculumIndex): Placement {
  const out: Placement = {
    course_id: p.course_id || null,
    chapter_id: p.chapter_id || null,
    topic_id: p.topic_id || null,
    sub_topic_id: p.sub_topic_id || null,
  };
  if (out.sub_topic_id && !out.topic_id) out.topic_id = index.subTopicTopic.get(out.sub_topic_id) ?? null;
  if (out.topic_id && !out.chapter_id) out.chapter_id = index.topicChapter.get(out.topic_id) ?? null;
  if (out.chapter_id && !out.course_id) out.course_id = index.chapterCourse.get(out.chapter_id) ?? null;
  return out;
}

// ---------------------------------------------------------------------------
// Change detection
// ---------------------------------------------------------------------------

export function normalizedText(value: any): string {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

interface ComparableOption {
  option_text: string;
  is_correct: boolean;
}

interface ComparableQuestion extends Placement {
  question_text: string;
  explanation?: string;
  options: ComparableOption[];
}

export interface QuestionDiff {
  text_changed: boolean;
  /** "added" when the stored question had no explanation, "improved" when it changed. */
  explanation: "added" | "improved" | null;
  curriculum_changed: boolean;
  options_changed: boolean;
  answer_changed: boolean;
  metadata_changed: boolean;
  any: boolean;
}

function correctKey(options: ComparableOption[]): string {
  return options
    .map((o, i) => (o.is_correct ? `${i}:${normalizedText(o.option_text)}` : null))
    .filter(Boolean)
    .join("|");
}

/**
 * Compares an uploaded question with the stored one. Fields the file leaves
 * out (no explanation, no curriculum ids, no options) count as "unchanged",
 * because the update only sends fields the file provides.
 */
export function diffQuestion(
  stored: ComparableQuestion,
  uploaded: ComparableQuestion,
  rawUploaded: any,
  rawStored: any
): QuestionDiff {
  const textChanged = normalizedText(stored.question_text) !== normalizedText(uploaded.question_text);

  let explanation: QuestionDiff["explanation"] = null;
  const oldExplanation = normalizedText(stored.explanation);
  const newExplanation = normalizedText(uploaded.explanation);
  if (newExplanation && !oldExplanation) explanation = "added";
  else if (newExplanation && newExplanation !== oldExplanation) explanation = "improved";

  let curriculumChanged = false;
  for (const key of ["course_id", "chapter_id", "topic_id", "sub_topic_id"] as const) {
    const next = uploaded[key] || null;
    if (next !== null && next !== (stored[key] || null)) curriculumChanged = true;
  }

  const oldOptions = stored.options || [];
  const newOptions = uploaded.options || [];
  let optionsChanged = false;
  let answerChanged = false;
  if (newOptions.length > 0) {
    optionsChanged =
      oldOptions.length !== newOptions.length ||
      oldOptions.some(
        (o, i) =>
          normalizedText(o.option_text) !== normalizedText(newOptions[i]?.option_text) ||
          Boolean(o.is_correct) !== Boolean(newOptions[i]?.is_correct)
      );
    answerChanged = correctKey(oldOptions) !== correctKey(newOptions);
  }

  let metadataChanged = false;
  for (const key of ["difficulty", "bloom_level"]) {
    const next = rawUploaded?.[key];
    if (next !== undefined && next !== null && next !== "" && String(next).toLowerCase() !== String(rawStored?.[key] ?? "").toLowerCase()) {
      metadataChanged = true;
    }
  }
  const nextPoints = rawUploaded?.points ?? rawUploaded?.marks;
  if (nextPoints !== undefined && nextPoints !== null && Number(nextPoints) !== Number(rawStored?.points ?? rawStored?.marks ?? 1)) {
    metadataChanged = true;
  }

  const any = textChanged || explanation !== null || curriculumChanged || optionsChanged || metadataChanged;
  return {
    text_changed: textChanged,
    explanation,
    curriculum_changed: curriculumChanged,
    options_changed: optionsChanged,
    answer_changed: answerChanged,
    metadata_changed: metadataChanged,
    any,
  };
}

/** Exam-level fields the department update may change. */
export function changedExamFields(stored: any, uploaded: any): Record<string, any> {
  const changes: Record<string, any> = {};
  const title = normalizedText(uploaded?.exam_title || uploaded?.title);
  if (title && title !== normalizedText(stored?.exam_title || stored?.name)) changes.exam_title = title;
  if (uploaded?.description !== undefined && uploaded.description !== null &&
      normalizedText(uploaded.description) !== normalizedText(stored?.description)) {
    changes.description = uploaded.description;
  }
  for (const key of ["category_id", "total_time", "passing_percentage"]) {
    const next = uploaded?.[key];
    if (next !== undefined && next !== null && next !== "" && Number(next) !== Number(stored?.[key])) {
      changes[key] = Number(next);
    }
  }
  if (uploaded?.academic_year !== undefined && uploaded.academic_year !== null &&
      String(uploaded.academic_year) !== String(stored?.academic_year ?? "")) {
    changes.academic_year = uploaded.academic_year;
  }
  return changes;
}
