import { NextRequest, NextResponse } from "next/server";
import { adminTokenStore } from "@/lib/admin-token-store";
import {
  changedExamFields,
  diffQuestion,
  examQuestionRecords,
  findOwnershipProblems,
  hasPlacement,
  loadCurriculumIndex,
  loadDepartmentSnapshot,
  normalizedText,
  placementProblems,
  recordId,
  resolvePlacement,
  type DepartmentSnapshot,
} from "@/lib/exam-import-checks";

function resolveAuthHeader(request: NextRequest, authHeader?: string | null): string {
  if (authHeader && authHeader.trim().length > 10) return authHeader;
  const headerFromReq = request.headers.get("authorization") || request.headers.get("Authorization");
  if (headerFromReq && headerFromReq.trim().length > 10) return headerFromReq;
  return adminTokenStore.getAuthHeader();
}

interface CleanOption {
  id?: number;
  option_label?: string;
  option_text: string;
  is_correct: boolean;
  order_number?: number;
}

interface CleanQuestion {
  id?: number;
  question_text: string;
  explanation?: string;
  answer?: string | null;
  points?: number;
  difficulty?: string;
  bloom_level?: string | null;
  knowledge_domain?: string | null;
  domain?: string | null;
  question_type?: string;
  topic_id?: number | null;
  topic_name?: string;
  course_id?: number | null;
  chapter_id?: number | null;
  sub_topic_id?: number | null;
  order_number?: number;
  image_url?: string | null;
  options: CleanOption[];
}

function toId(value: any): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function firstText(...values: any[]): string | null {
  for (const v of values) {
    if (typeof v === "string" && v.trim()) return v.trim();
    if (typeof v === "number" && Number.isFinite(v)) return String(v);
  }
  return null;
}

const BACKEND_BLOOM_LEVELS = ["remember", "understand", "apply", "analyze", "evaluate", "create"];
const BACKEND_DOMAINS = ["cognitive", "affective", "psychomotor"];

/**
 * Metadata fields accepted by POST/PUT /questions. Mirrors the fields the
 * "Edit Question Metadata" dialog saves, so imported questions keep their
 * curriculum placement, knowledge domain, Bloom level and answer key.
 */
function questionMetadataPayload(q: CleanQuestion): Record<string, any> {
  const payload: Record<string, any> = {
    difficulty: q.difficulty || "medium",
    question_type: q.question_type || "multiple_choice",
  };
  if (q.knowledge_domain) {
    payload.knowledge_domain = q.knowledge_domain;
  }
  if (q.domain) {
    const lowerDomain = q.domain.toLowerCase();
    if (BACKEND_DOMAINS.includes(lowerDomain)) payload.domain = lowerDomain;
  }
  const lowerBloom = (q.bloom_level || "").toLowerCase();
  if (lowerBloom && BACKEND_BLOOM_LEVELS.includes(lowerBloom)) payload.bloom_level = lowerBloom;
  if (q.course_id) payload.course_id = q.course_id;
  if (q.chapter_id) payload.chapter_id = q.chapter_id;
  if (q.topic_id) payload.topic_id = q.topic_id;
  if (q.sub_topic_id) payload.sub_topic_id = q.sub_topic_id;
  if (q.answer) payload.answer = q.answer;
  if (q.order_number) payload.order_number = q.order_number;
  return payload;
}

interface CleanExam {
  id: number;
  exam_title: string;
  description?: string;
  category_id?: number;
  category_name?: string;
  department_id?: number | null;
  department_name?: string;
  course_id?: number | null;
  curriculum_id?: number | null;
  academic_year?: string | null;
  exam_type?: string;
  total_time?: number;
  passing_percentage?: number;
  audience?: string;
  is_active?: boolean;
  is_premium?: boolean;
  instructions?: string[] | string;
  created_at?: string;
  questions: CleanQuestion[];
}

/**
 * Normalizes question options into standard format.
 */
function normalizeOptions(rawOptions: any[]): CleanOption[] {
  if (!Array.isArray(rawOptions)) return [];
  return rawOptions.map((opt, idx) => {
    const text = typeof opt === "string" ? opt : (opt.option_text || opt.text || "");
    const isCorrect = typeof opt === "object" && opt !== null
      ? Boolean(opt.is_correct || opt.is_correct === 1 || opt.isCorrect)
      : false;
    return {
      id: toId(opt?.id ?? opt?.database_id) || undefined,
      option_label: firstText(opt?.option_label, opt?.label) || undefined,
      option_text: text,
      is_correct: isCorrect,
      order_number: opt?.order_number || idx + 1,
    };
  });
}

/**
 * Normalizes questions extracted from various backend response shapes.
 */
function normalizeQuestions(rawQuestions: any[]): CleanQuestion[] {
  if (!Array.isArray(rawQuestions)) return [];
  return rawQuestions
    .map((item): CleanQuestion | null => {
      // Unpack nested question object if wrapped (e.g. { question: {...}, order_number: 1 })
      const q = item.question || item;
      const text = q.question_text || q.text || q.title || "";
      if (!text) return null;

      const rawOpts = q.options || q.question_options || [];
      return {
        id: toId(q.id ?? q.database_id ?? q.external_id) || undefined,
        question_text: text,
        explanation: q.explanation || "",
        answer: firstText(q.answer, q.correct_answer, q.correctAnswer),
        points: Number(item.points || q.points) || 1,
        difficulty: q.difficulty || "medium",
        bloom_level: firstText(q.bloom_level, q.bloom_taxonomy, q.bloomLevel, q.bloom)?.toLowerCase() || null,
        knowledge_domain: firstText(q.knowledge_domain, q.knowledgeDomain),
        domain: firstText(q.domain, q.learning_domain),
        question_type: q.question_type || (rawOpts.length > 0 ? "multiple_choice" : "open"),
        topic_id: toId(q.topic_id ?? q.topic?.id ?? q.topicId),
        topic_name: q.topic?.name || q.topic?.topic_name || q.topic_name,
        course_id: toId(q.course_id ?? q.course?.id ?? q.courseId),
        chapter_id: toId(q.chapter_id ?? q.chapter?.id ?? q.chapterId),
        sub_topic_id: toId(q.sub_topic_id ?? q.subtopic_id ?? q.subTopicId ?? q.sub_topic?.id ?? q.subtopic?.id),
        order_number: q.order_number || item.order_number || 1,
        image_url: q.image_url || q.media_url || q.question_image || null,
        options: normalizeOptions(rawOpts),
      };
    })
    .filter((q): q is CleanQuestion => q !== null);
}

/** Raw uploaded exam payload plus any config overrides sent alongside it. */
interface UploadedPayload {
  parsed: any;
  config: Record<string, any>;
}

/**
 * Parses uploaded JSON and any accompanying configuration overrides
 * from either multipart FormData or raw JSON text.
 */
async function parseUploadedPayload(request: NextRequest): Promise<UploadedPayload> {
  const contentType = request.headers.get("content-type") || "";
  let config: Record<string, any> = {};

  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData();
    const file = formData.get("json_file") || formData.get("file");

    const rawConfig = formData.get("config");
    if (rawConfig && typeof rawConfig === "string") {
      try {
        config = JSON.parse(rawConfig);
      } catch {}
    }

    for (const key of [
      "exam_title", "description", "category_id", "department_id",
      "course_id", "academic_year", "total_time", "passing_percentage",
      "is_active", "is_premium", "audience", "password", "instructions",
      "allow_duplicates",
    ]) {
      const val = formData.get(key);
      if (val !== null && val !== undefined && val !== "") {
        if (["is_active", "is_premium", "allow_duplicates"].includes(key)) {
          // FormData transports booleans as strings; Boolean("false") is true.
          config[key] = isTruthyFlag(val);
        } else if (key === "instructions" && typeof val === "string") {
          try {
            const decoded = JSON.parse(val);
            config[key] = Array.isArray(decoded) ? decoded : val;
          } catch {
            config[key] = val;
          }
        } else {
          config[key] = val;
        }
      }
    }

    if (!file) {
      const keys = Array.from(formData.keys());
      throw new Error("No file uploaded (keys found: " + keys.join(", ") + "). Please select a JSON file to upload. Content-Type: " + contentType);
    }

    let parsed: any;
    if (typeof (file as any).text === "function") {
      const fileText = await (file as any).text();
      parsed = JSON.parse(fileText);
    } else if (typeof file === "string") {
      parsed = JSON.parse(file);
    } else {
      throw new Error("Unable to read uploaded file format.");
    }
    return { parsed, config };
  }

  const rawBody = await request.text();
  if (!rawBody.trim()) {
    throw new Error("Request body is empty. Please provide JSON payload. Content-Type: " + contentType);
  }
  const parsed = JSON.parse(rawBody);
  if (parsed?.config && typeof parsed.config === "object") {
    config = parsed.config;
  }
  return { parsed, config };
}

async function parseUploadedJson(request: NextRequest): Promise<any> {
  const payload = await parseUploadedPayload(request);
  return payload.parsed;
}

/**
 * Normalizes input JSON into an array of exam definitions.
 */
function extractExamsList(parsed: any): any[] {
  if (Array.isArray(parsed)) return parsed;
  if (Array.isArray(parsed?.exams)) return parsed.exams;
  if (Array.isArray(parsed?.data)) return parsed.data;
  if (parsed?.exam) return [parsed.exam];
  if (parsed?.exam_title || parsed?.title) return [parsed];
  return [];
}

/**
 * GET /admin/exams/export
 * Exports exams and their questions bundle as JSON.
 */
export async function handleExamExport(
  request: NextRequest,
  backendUrl: string,
  rawAuthHeader: string | null
): Promise<NextResponse> {
  try {
    const authHeader = resolveAuthHeader(request, rawAuthHeader);
    if (!authHeader) {
      return NextResponse.json(
        { ok: false, error: "Authentication required for exam export." },
        { status: 401 }
      );
    }

    const searchParams = request.nextUrl.searchParams;
    const departmentId = searchParams.get("department_id");
    const requestedExamIds = searchParams
      .getAll("exam_ids[]")
      .concat(searchParams.getAll("exam_ids"))
      .flatMap((value) => value.split(","))
      .map((value) => Number.parseInt(value, 10))
      .filter((id) => Number.isInteger(id) && id > 0);
    const uniqueExamIds = Array.from(new Set(requestedExamIds));
    const rawExamIdValues = searchParams.getAll("exam_ids[]").concat(searchParams.getAll("exam_ids"));
    if (rawExamIdValues.length > 0 && uniqueExamIds.length === 0) {
      return NextResponse.json(
        { ok: false, error: "exam_ids must contain one or more positive integer IDs." },
        { status: 400 }
      );
    }

    if (departmentId !== null && (!/^\d+$/.test(departmentId) || Number(departmentId) <= 0)) {
      return NextResponse.json(
        { ok: false, error: "department_id must be a positive integer." },
        { status: 400 }
      );
    }

    const baseApi = backendUrl.replace(/\/api\/?$/, "");
    const backendQuery = new URLSearchParams();
    if (departmentId) backendQuery.set("department_id", departmentId);
    uniqueExamIds.forEach((id) => backendQuery.append("exam_ids[]", String(id)));

    // Use the dedicated staff/admin export endpoint. The regular
    // /exams/{id}/questions endpoint is protected by student department and
    // exam-access middleware, so it can reject legitimate CMS administrators.
    const queryString = backendQuery.toString();
    const exportUrl = `${baseApi}/api/v1/admin/exams/export${queryString ? `?${queryString}` : ""}`;
    const headers: HeadersInit = {
      Accept: "application/json",
      "X-Requested-With": "XMLHttpRequest",
      Authorization: authHeader,
    };

    const response = await fetch(exportUrl, { method: "GET", headers, cache: "no-store" });
    if (!response.ok) {
      const body = await response.text().catch(() => "");
      console.error("[API Export] Backend admin export failed:", {
        status: response.status,
        statusText: response.statusText,
        body: body.slice(0, 1000),
      });
      const message = (() => {
        try {
          const parsed = JSON.parse(body);
          return parsed.message || parsed.error || response.statusText;
        } catch {
          return body || response.statusText;
        }
      })();
      return NextResponse.json(
        { ok: false, error: `Backend exam export failed (${response.status}): ${message}` },
        { status: response.status >= 400 && response.status < 600 ? response.status : 502 }
      );
    }

    const payload = await response.json().catch(() => null);
    if (!payload || !Array.isArray(payload.exams)) {
      throw new Error("Backend admin export returned an invalid or incomplete JSON payload.");
    }

    const exportedExams: CleanExam[] = payload.exams.map((rawExam: any) => {
      const rawQuestions = Array.isArray(rawExam.questions) ? rawExam.questions : [];
      const questions = normalizeQuestions(rawQuestions.map((rawQuestion: any) => ({
        ...rawQuestion,
        id: rawQuestion.id ?? rawQuestion.database_id,
        points: rawQuestion.points ?? rawQuestion.marks,
        options: Array.isArray(rawQuestion.options)
          ? rawQuestion.options.map((option: any, index: number) => ({
              ...option,
              id: option.id ?? option.database_id,
              option_text: option.option_text ?? option.text ?? "",
              order_number: option.order_number ?? index + 1,
            }))
          : [],
      })));
      if (questions.length !== rawQuestions.length) {
        throw new Error(
          `Exam ${rawExam.id ?? rawExam.database_id} contains ${rawQuestions.length} backend questions but only ${questions.length} could be normalized. Export was stopped to avoid losing questions.`
        );
      }

      return {
        id: Number(rawExam.id ?? rawExam.database_id),
        exam_title: rawExam.exam_title || rawExam.title || rawExam.name || `Exam #${rawExam.id ?? rawExam.database_id}`,
        description: rawExam.description || "",
        category_id: rawExam.category_id,
        category_name: rawExam.category_name || rawExam.category?.name,
        department_id: rawExam.department_id ?? null,
        department_name: rawExam.department_name || rawExam.department?.name,
        course_id: rawExam.course_id ?? null,
        curriculum_id: rawExam.curriculum_id ?? null,
        exam_type: rawExam.exam_type || rawExam.category_name || "Standard",
        total_time: rawExam.total_time,
        passing_percentage: rawExam.passing_percentage,
        audience: rawExam.audience || (rawExam.is_premium ? "premium" : "public"),
        is_active: Boolean(rawExam.is_active),
        is_premium: Boolean(rawExam.is_premium),
        academic_year: rawExam.academic_year ?? null,
        instructions: rawExam.instructions || [],
        created_at: rawExam.created_at,
        questions,
      };
    });

    if (exportedExams.some((exam) => !Number.isInteger(exam.id) || exam.id <= 0)) {
      throw new Error("Backend export included an exam without a valid database ID.");
    }

    // Department filtering is also verified locally; never include another
    // department's exam even if the backend unexpectedly returns one.
    const filteredExams = departmentId
      ? exportedExams.filter((exam) => Number(exam.department_id) === Number(departmentId))
      : exportedExams;

    if (filteredExams.length !== exportedExams.length) {
      throw new Error("Backend export returned exams outside the requested department. Export was stopped.");
    }

    if (uniqueExamIds.length > 0) {
      const returnedIds = new Set(exportedExams.map((exam) => exam.id));
      const missingIds = uniqueExamIds.filter((id) => !returnedIds.has(id));
      if (missingIds.length > 0) {
        throw new Error(`Incomplete export: requested exam IDs were not returned: ${missingIds.join(", ")}.`);
      }
    }

    const expectedExamCount = Number(payload.total_exams);
    if (Number.isFinite(expectedExamCount) && expectedExamCount !== exportedExams.length) {
      throw new Error(
        `Incomplete export: backend reported ${expectedExamCount} exams but returned ${exportedExams.length}.`
      );
    }

    filteredExams.sort((a, b) => a.id - b.id);
    const totalQuestions = filteredExams.reduce((sum, exam) => sum + exam.questions.length, 0);

    return NextResponse.json({
      version: "1.0",
      schema_version: payload.schema_version || "1.0",
      exported_at: payload.exported_at || new Date().toISOString(),
      total_exams: filteredExams.length,
      total_questions: totalQuestions,
      exams: filteredExams,
      // Keep the legacy alias for existing JSON import/export consumers.
      data: filteredExams,
    });
  } catch (error: any) {
    console.error("[API Export] Error during export:", error.message);
    return NextResponse.json(
      { ok: false, error: "Failed to export exams: " + error.message },
      { status: 500 }
    );
  }
}

/**
 * POST /admin/exams/create-new
 * Creates new exams and their questions from an uploaded JSON file.
 */
export async function handleExamCreateNew(
  request: NextRequest,
  backendUrl: string,
  rawAuthHeader: string | null
): Promise<NextResponse> {
  const startTime = Date.now();
  console.log('[API Create New] Starting...');
  try {
    const authHeader = resolveAuthHeader(request, rawAuthHeader);
    const { parsed: parsedJson, config } = await parseUploadedPayload(request);
    const examsToCreate = extractExamsList(parsedJson);

    if (examsToCreate.length === 0) {
      console.log(`[API Create New] No exams found in ${Date.now() - startTime}ms`);
      return NextResponse.json(
        { ok: false, error: "No valid exam definitions found in JSON file." },
        { status: 400 }
      );
    }

    console.log(`[API Create New] Processing ${examsToCreate.length} exams...`);

    const baseApi = backendUrl.replace(/\/api\/?$/, "");
    const headers: HeadersInit = {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-Requested-With": "XMLHttpRequest",
      Authorization: authHeader,
    };

    // In a single-exam file the admin form may override the exam values.
    // In a multi-exam file each exam keeps its own values from the file.
    const isMulti = examsToCreate.length > 1;
    const cfg: Record<string, any> = isMulti ? {} : config;
    const allowDuplicates = isTruthyFlag(config.allow_duplicates ?? parsedJson?.allow_duplicates);

    // ------------------------------------------------------------------
    // Step 1: check the whole file before creating anything, so a bad exam
    // or question never leaves half an import behind.
    // ------------------------------------------------------------------
    const errors: string[] = [];
    const warnings: string[] = [];
    const planned: PlannedExam[] = [];

    examsToCreate.forEach((examItem, examIndex) => {
      const examTitle = String(cfg.exam_title || examItem.exam_title || examItem.title || "").trim();
      const label = isMulti
        ? `Exam ${examIndex + 1}${examTitle ? ` ("${examTitle}")` : ""}`
        : examTitle ? `"${examTitle}"` : "The exam";

      if (!examTitle) {
        errors.push(`${label}: Exam title is required and cannot be empty.`);
      }

      const categoryId = Number(cfg.category_id || examItem.category_id);
      if (!categoryId || isNaN(categoryId) || categoryId <= 0) {
        errors.push(
          isMulti
            ? `${label}: has no valid exam category. A multi-exam file must give each exam its own category_id; the form category is used only for a single-exam file.`
            : `${label}: Exam category is required. Please select a valid category.`
        );
      }

      const rawDuration = cfg.total_time ?? cfg.duration_minutes ?? examItem.total_time ?? examItem.duration_minutes;
      const totalTime = Number(rawDuration);
      if (!totalTime || isNaN(totalTime) || totalTime < 1) {
        errors.push(`${label}: Allocated examination time is required and must be at least 1 minute.`);
      }

      const departmentId = cfg.department_id !== undefined
        ? (cfg.department_id ? Number(cfg.department_id) : null)
        : (examItem.department_id ? Number(examItem.department_id) : null);

      const courseId = cfg.course_id !== undefined
        ? (cfg.course_id ? Number(cfg.course_id) : null)
        : (examItem.course_id ? Number(examItem.course_id) : null);

      const passingPercentage = cfg.passing_percentage !== undefined
        ? Math.max(0, Math.min(100, Number(cfg.passing_percentage) || 50))
        : (examItem.passing_percentage !== undefined ? Number(examItem.passing_percentage) : 50);

      const isActive = cfg.is_active !== undefined
        ? Boolean(cfg.is_active)
        : (examItem.is_active !== undefined ? Boolean(examItem.is_active) : false);

      const isPremium = cfg.is_premium !== undefined
        ? Boolean(cfg.is_premium)
        : Boolean(examItem.is_premium || examItem.audience === "premium");

      const audience = cfg.audience || (isPremium ? "premium" : "public");

      const academicYear = String(cfg.academic_year || examItem.academic_year || "").trim() || null;
      const description = (cfg.description !== undefined ? cfg.description : examItem.description) || "";
      const password = cfg.password || examItem.password || null;

      const examPayload: any = {
        exam_title: examTitle,
        description,
        category_id: categoryId,
        department_id: departmentId,
        course_id: courseId,
        total_time: totalTime,
        passing_percentage: passingPercentage,
        audience,
        is_active: isActive,
        is_premium: isPremium,
        academic_year: academicYear,
      };
      if (password) examPayload.password = password;
      const rawInstructions = Array.isArray(cfg.instructions) && cfg.instructions.length > 0
        ? cfg.instructions
        : Array.isArray(examItem.instructions) ? examItem.instructions : [];
      const examInstructions = normalizeExamInstructions(rawInstructions);
      if (examInstructions.length > 0) {
        examPayload.instructions = examInstructions;
      }

      // Normalize once so the atomic payload and the fallback both carry the
      // same canonical metadata fields (course, chapter, topic, sub-topic,
      // knowledge domain, Bloom level, answer key).
      const rawQuestions: any[] = Array.isArray(examItem.questions)
        ? examItem.questions
        : Array.isArray(examItem.exam_questions) ? examItem.exam_questions : [];
      const questions = normalizeQuestions(rawQuestions);

      if (rawQuestions.length === 0) {
        errors.push(`${label}: has no questions.`);
      } else if (questions.length < rawQuestions.length) {
        errors.push(`${label}: ${rawQuestions.length - questions.length} question(s) have no question text.`);
      }

      // Raw questions that survived normalization, in the same order.
      const keptRaw = rawQuestions
        .map((item: any) => item?.question || item)
        .filter((q: any) => Boolean(q?.question_text || q?.text || q?.title));

      questions.forEach((q, qIndex) => {
        const where = `${label}, question ${qIndex + 1}`;
        const explicitType = String(keptRaw[qIndex]?.question_type || "").trim().toLowerCase();
        const isChoice = !explicitType || CHOICE_QUESTION_TYPES.includes(explicitType);
        if (!isChoice) return;
        if (q.options.length === 0) {
          errors.push(`${where}: has no answer options. Add options, or set question_type if it is not a multiple-choice question.`);
          return;
        }
        if (q.options.some((o) => !String(o.option_text || "").trim())) {
          errors.push(`${where}: has an answer option with no text.`);
        }
        const correctCount = q.options.filter((o) => o.is_correct).length;
        if (correctCount === 0) {
          errors.push(`${where}: has no option marked as the correct answer.`);
        } else if (correctCount > 1 && explicitType !== "multiple_select") {
          warnings.push(`${where}: has ${correctCount} options marked correct.`);
        }
        if (q.options.length < 2) {
          warnings.push(`${where}: has only one answer option.`);
        }
      });

      planned.push({
        label,
        examItem,
        examTitle,
        departmentId: departmentId && !isNaN(departmentId) ? departmentId : null,
        courseId: courseId && !isNaN(courseId) && courseId > 0 ? courseId : null,
        examPayload,
        atomicConfig: {
          ...cfg,
          exam_title: examTitle,
          category_id: categoryId,
          department_id: departmentId,
          course_id: courseId,
          total_time: totalTime,
          passing_percentage: passingPercentage,
          is_active: isActive,
          is_premium: isPremium,
          audience,
          academic_year: academicYear,
          description,
          password,
          // The backend validates instructions as { content } objects.
          instructions: examInstructions,
        },
        questions,
      });
    });

    if (errors.length > 0) {
      return createRefusal(errors, warnings);
    }

    // Two exams with the same title in one file are almost always a mistake.
    if (!allowDuplicates) {
      const seen = new Map<string, string>();
      for (const plan of planned) {
        const key = `${plan.departmentId ?? "none"}|${normalizedText(plan.examTitle).toLowerCase()}`;
        const earlier = seen.get(key);
        if (earlier) {
          errors.push(`${plan.label}: has the same title as ${earlier} in this file.`);
        } else {
          seen.set(key, plan.label);
        }
      }
    }

    // ------------------------------------------------------------------
    // Step 2: department checks. Curriculum ids must belong to the exam's
    // department and fit together; titles must not already exist there.
    // ------------------------------------------------------------------
    const departmentIds = Array.from(new Set(planned.map((p) => p.departmentId).filter((d): d is number => d !== null)));
    for (const deptId of departmentIds) {
      const deptPlans = planned.filter((p) => p.departmentId === deptId);

      if (deptPlans.some((p) => p.courseId || p.questions.some((q) => hasPlacement(q)))) {
        const curriculum = await loadCurriculumIndex(baseApi, headers, deptId);
        if (!curriculum) {
          errors.push(`Couldn't load the curriculum of department ${deptId} to check where the questions belong.`);
        } else {
          for (const plan of deptPlans) {
            if (plan.courseId && !curriculum.courses.has(plan.courseId)) {
              errors.push(`${plan.label}: course ${plan.courseId} is not in this department's curriculum.`);
            }
            plan.questions.forEach((q, qIndex) => {
              const problems = placementProblems(q, curriculum);
              for (const problem of problems) {
                errors.push(`${plan.label}, question ${qIndex + 1}: ${problem}.`);
              }
              if (problems.length > 0) return;
              // Fill missing parents from the child (a topic knows its chapter and course).
              Object.assign(q, resolvePlacement(q, curriculum));
            });

            // An exam file often has no course on the exam itself (old exports).
            // If every mapped question sits in one course, tie the exam to it.
            if (!plan.courseId) {
              const mappedCourses = new Set(
                plan.questions.map((q) => q.course_id).filter((c): c is number => Boolean(c))
              );
              if (mappedCourses.size === 1) {
                plan.courseId = Array.from(mappedCourses)[0];
                plan.examPayload.course_id = plan.courseId;
                plan.atomicConfig.course_id = plan.courseId;
              } else if (mappedCourses.size > 1) {
                warnings.push(
                  `${plan.label}: its questions are mapped to ${mappedCourses.size} different courses, so the exam is not tied to one course.`
                );
              }
            }

            // One exam, one course: mapped questions must match; unmapped ones get the course.
            plan.questions.forEach((q, qIndex) => {
              if (!plan.courseId) return;
              if (!q.course_id) {
                q.course_id = plan.courseId;
              } else if (q.course_id !== plan.courseId) {
                errors.push(
                  `${plan.label}, question ${qIndex + 1}: mapped to course ${q.course_id}, but the exam is assigned to course ${plan.courseId}.`
                );
              }
            });
          }
        }
      }

      if (!allowDuplicates) {
        const snapshot = await loadDepartmentSnapshot(baseApi, headers, deptId);
        if (!snapshot) {
          warnings.push(`Couldn't check department ${deptId} for exams that already exist.`);
        } else {
          const existingTitles = new Map<string, number>();
          snapshot.exams.forEach((exam, id) => {
            const t = normalizedText(exam?.exam_title || exam?.name).toLowerCase();
            if (t && !existingTitles.has(t)) existingTitles.set(t, id);
          });
          for (const plan of deptPlans) {
            const existingId = existingTitles.get(normalizedText(plan.examTitle).toLowerCase());
            if (existingId) {
              errors.push(`${plan.label}: an exam with this title already exists in this department (exam ${existingId}). Use "Update existing exams" to change it, or allow duplicates to import it again.`);
            }
          }
        }
      }
    }

    for (const plan of planned) {
      if (plan.departmentId === null && plan.courseId) {
        warnings.push(`${plan.label}: has no department, so course ${plan.courseId} and its questions were not checked against a curriculum.`);
      }
      if (plan.departmentId === null && plan.questions.some((q) => hasPlacement(q))) {
        warnings.push(`${plan.label}: has no department, so its curriculum places were not checked against a department.`);
      }
    }

    if (errors.length > 0) {
      return createRefusal(errors, warnings);
    }

    // ------------------------------------------------------------------
    // Step 3: create. If anything fails, remove what this import created
    // so the department is left as it was.
    // ------------------------------------------------------------------
    const createdResults: any[] = [];
    const createdForRollback: { examId: number; questionIds: number[] }[] = [];
    let totalQuestionsCreated = 0;
    let totalCalculatedMarks = 0;

    try {
      // Multi-exam files: create every exam in one backend transaction so any
      // failure rolls back the whole import. If the backend does not have the
      // route yet (404/405), fall through to the per-exam flow below.
      if (planned.length > 1) {
        let multiRes: Response | null = null;
        try {
          multiRes = await fetch(`${baseApi}/api/v1/admin/exams/create-many`, {
            method: "POST",
            headers,
            body: JSON.stringify({
              exams: planned.map((plan) => ({ ...plan.examPayload, questions: plan.questions })),
            }),
          });
        } catch (multiErr: any) {
          console.warn("[API Create New] create-many unavailable, falling back:", multiErr.message);
        }

        if (multiRes?.ok) {
          const multiData = await multiRes.json();
          const multiResults = (multiData.exams || []).map((e: any) => ({
            id: e.exam_id,
            exam_title: e.exam_title,
            questions_count: e.total_questions_created,
          }));
          return NextResponse.json(
            {
              ok: true,
              success: true,
              message: `Successfully created ${multiData.total_exams_created} exam(s) with ${multiData.total_questions_created} question(s).`,
              created_exams: multiResults,
              exam_id: multiResults[0]?.id || null,
              total_exams_created: multiData.total_exams_created,
              total_questions_created: multiData.total_questions_created,
              total_marks: multiData.total_marks,
              warnings,
            },
            { status: 201 }
          );
        }

        if (multiRes && multiRes.status !== 404 && multiRes.status !== 405) {
          const errData = await multiRes.json().catch(() => ({}));
          throw new ImportStepError(
            [`The import stopped: ${backendErrorText(errData, multiRes.status).replace(/\.+$/, "")}.`],
            { backendError: multiRes.status >= 500, backendResponse: errData, backendStatus: multiRes.status }
          );
        }
      }

      for (const plan of planned) {
        const { examItem, examTitle, questions } = plan;
        const hasMetadataToPreserve = questions.some(
          (q) =>
            q.course_id ||
            q.chapter_id ||
            q.topic_id ||
            q.sub_topic_id ||
            q.knowledge_domain ||
            q.bloom_level ||
            q.answer ||
            q.image_url
        );

        // Always use the backend's transactional importer to create the exam
        // and all its questions in a single atomic database transaction.
        {
          const atomicController = new AbortController();
          const atomicTimer = setTimeout(() => atomicController.abort(), 120_000);
          let atomicRes: Response;
          try {
            atomicRes = await fetch(`${baseApi}/api/v1/admin/exams/create-json`, {
              method: "POST",
              headers,
              signal: atomicController.signal,
              body: JSON.stringify({
                exam: plan.examPayload.instructions
                  ? { ...examItem, instructions: plan.examPayload.instructions }
                  : examItem,
                questions,
                config: plan.atomicConfig,
              }),
            });
          } catch (atomicErr: any) {
            const reason = atomicErr?.name === "AbortError"
              ? "The transactional import request timed out."
              : "The transactional import request lost its connection.";
            throw new ImportStepError([
              `${plan.label}: ${reason} Its final database status is unknown, so the system did not retry and risk creating a duplicate. Check the exam list before trying again.`,
            ], { backendError: true });
          } finally {
            clearTimeout(atomicTimer);
          }

          if (atomicRes.ok) {
            const atomicData = await atomicRes.json().catch(() => null);
            const atomicExamId = atomicData?.exam_id || atomicData?.data?.id || atomicData?.created_exams?.[0]?.id;
            if (!atomicExamId) {
              throw new ImportStepError([
                `${plan.label}: the backend returned success without an exam ID. Check the exam list before retrying.`,
              ]);
            }
            createdForRollback.push({ examId: Number(atomicExamId), questionIds: [] });
            const qCount = atomicData?.total_questions_created ?? questions.length;
            createdResults.push({ id: atomicExamId, exam_title: examTitle, questions_count: qCount });
            totalQuestionsCreated += qCount;
            totalCalculatedMarks += (atomicData?.total_marks ?? 0);
            continue; // Next exam
          }

          // If the transactional route does not exist (404/405), fall back to sequential.
          if (atomicRes.status !== 404 && atomicRes.status !== 405) {
            const errData = await atomicRes.json().catch(() => ({}));
            throw new ImportStepError(
              [`${plan.label}: transactional exam creation was rejected (${backendErrorText(errData, atomicRes.status)}). No fallback was attempted.`],
              { backendError: atomicRes.status >= 500, backendResponse: errData, backendStatus: atomicRes.status }
            );
          }
          console.warn(`[API Create New] Transactional endpoint returned ${atomicRes.status}; using the supported sequential fallback.`);
        }

        // Fallback: Create the exam via standard Laravel API
        const examRes = await fetch(`${baseApi}/api/v1/exams`, {
          method: "POST",
          headers,
          body: JSON.stringify(plan.examPayload),
        });

        if (!examRes.ok) {
          const errData = await examRes.json().catch(() => ({}));
          throw new ImportStepError(
            [`${plan.label}: the exam could not be created (${backendErrorText(errData, examRes.status)}).`],
            { backendError: examRes.status >= 500, backendResponse: errData, backendStatus: examRes.status }
          );
        }

        const examData = await examRes.json();
        const createdExam = examData?.data || examData;
        const newExamId = createdExam?.id;
        if (!newExamId) {
          throw new ImportStepError([`${plan.label}: the server did not return an id for the new exam.`]);
        }
        const rollbackEntry = { examId: Number(newExamId), questionIds: [] as number[] };
        createdForRollback.push(rollbackEntry);

        // 2. Create questions in concurrent batches of 5 for speed, but keep
        // the file's order when attaching them to the exam.
        const results: ({ id: number } | { error: string; backendFault: boolean; status: number; response?: any })[] = new Array(questions.length);
        const BATCH_SIZE = 5;
        for (let i = 0; i < questions.length; i += BATCH_SIZE) {
          const batch = questions.slice(i, i + BATCH_SIZE);
          await Promise.all(
            batch.map(async (q, offset) => {
              const index = i + offset;
              try {
                const qPayload: any = {
                  question_text: q.question_text,
                  explanation: q.explanation || "",
                  points: q.points || 1,
                  ...questionMetadataPayload(q),
                  options: q.options.map((o) => ({
                    option_text: o.option_text,
                    is_correct: o.is_correct ? 1 : 0,
                  })),
                };
                if (q.image_url) qPayload.question_image = q.image_url;

                const qRes = await fetch(`${baseApi}/api/v1/questions`, {
                  method: "POST",
                  headers,
                  body: JSON.stringify(qPayload),
                });
                const qData = await qRes.json().catch(() => null);
                const createdQ = qData?.data || qData;
                if (qRes.ok && createdQ?.id) {
                  results[index] = { id: Number(createdQ.id) };
                  rollbackEntry.questionIds.push(Number(createdQ.id));
                } else {
                  results[index] = {
                    error: backendErrorText(qData, qRes.status),
                    backendFault: qRes.status >= 500,
                    status: qRes.status,
                    response: qData,
                  };
                }
              } catch (qErr: any) {
                results[index] = {
                  error: qErr?.message || "request failed",
                  backendFault: true,
                  status: 0,
                };
              }
            })
          );
        }

        const failures: string[] = [];
        const failedResponses: { question: number; response: any }[] = [];
        let questionBackendFault = false;
        let firstFailureStatus: number | undefined;
        results.forEach((r, idx) => {
          if (!("error" in r)) return;
          if (firstFailureStatus === undefined && r.status > 0) firstFailureStatus = r.status;
          if (r.response !== undefined) failedResponses.push({ question: idx + 1, response: r.response });
          if (r.backendFault) {
            questionBackendFault = true;
            const statusText = r.status > 0 ? `HTTP ${r.status}` : "no response";
            failures.push(
              `${plan.label}, question ${idx + 1}: the backend server failed to save it (${statusText}: ${r.error}).`
            );
          } else {
            failures.push(`${plan.label}, question ${idx + 1}: could not be saved (${r.error}).`);
          }
        });
        if (failures.length > 0) {
          throw new ImportStepError(failures, {
            backendError: questionBackendFault,
            backendResponse: failedResponses.length > 0 ? failedResponses : undefined,
            backendStatus: firstFailureStatus,
          });
        }

        const orderedIds = results.map((r) => (r as { id: number }).id);

        // 3. Attach questions to the exam via batch endpoint, in file order
        if (orderedIds.length > 0) {
          const attachRes = await fetch(`${baseApi}/api/v1/exam-questions/batch`, {
            method: "POST",
            headers,
            body: JSON.stringify({ exam_id: newExamId, question_ids: orderedIds }),
          });
          if (!attachRes.ok) {
            const attachData = await attachRes.json().catch(() => ({}));
            throw new ImportStepError(
              [`${plan.label}: the questions could not be added to the exam (${backendErrorText(attachData, attachRes.status)}).`],
              { backendError: attachRes.status >= 500, backendResponse: attachData, backendStatus: attachRes.status }
            );
          }
        }

        totalQuestionsCreated += orderedIds.length;
        totalCalculatedMarks += questions.reduce((sum, q) => sum + (q.points || 1), 0);
        createdResults.push({ id: newExamId, exam_title: examTitle, questions_count: orderedIds.length });
      }
    } catch (stepError: any) {
      const stepErrors = stepError instanceof ImportStepError ? stepError.messages : [String(stepError?.message || stepError)];
      const notRemoved = await rollbackCreated(baseApi, headers, createdForRollback);
      const backendError = stepError instanceof ImportStepError && stepError.backendError;
      const tail = notRemoved.length > 0
        ? ` Some records could not be removed and need a manual check: ${notRemoved.join(", ")}.`
        : " Everything this import created was removed again.";
      const retryHint = backendError && notRemoved.length === 0
        ? " This is a backend server error, not a problem in your file. Try again later."
        : "";
      const headline = backendError ? "The backend server failed during the import" : "The import stopped";
      const backendResponse = stepError instanceof ImportStepError ? stepError.backendResponse : undefined;
      const backendStatus = stepError instanceof ImportStepError ? stepError.backendStatus : undefined;
      return NextResponse.json(
        {
          ok: false,
          backend_error: backendError,
          backend_status: backendStatus,
          backend_response: backendResponse,
          error: `${headline}: ${stepErrors[0].replace(/\.+$/, "")}${stepErrors.length > 1 ? ` (and ${stepErrors.length - 1} more problem(s))` : ""}.${tail}${retryHint}`,
          errors: stepErrors.slice(0, MAX_REPORTED_PROBLEMS),
          warnings,
          rolled_back: notRemoved.length === 0,
          not_removed: notRemoved,
          created_exams: [],
          total_exams_created: 0,
          total_questions_created: 0,
        },
        { status: 422 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        success: true,
        message: `Successfully created ${createdResults.length} exam(s) with ${totalQuestionsCreated} question(s).`,
        created_exams: createdResults,
        exam_id: createdResults[0]?.id || null,
        total_exams_created: createdResults.length,
        total_questions_created: totalQuestionsCreated,
        total_marks: totalCalculatedMarks,
        warnings,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("[API Create New] Error in " + (Date.now() - startTime) + "ms:", error.message);
    return NextResponse.json(
      { ok: false, error: "Failed to create exam from JSON: " + error.message },
      { status: 400 }
    );
  }
}

const CHOICE_QUESTION_TYPES = ["multiple_choice", "single_choice", "mcq", "true_false", "multiple_select"];
const MAX_REPORTED_PROBLEMS = 100;

interface PlannedExam {
  label: string;
  examItem: any;
  examTitle: string;
  departmentId: number | null;
  /** The course the exam is assigned to; every question must belong to it. */
  courseId: number | null;
  examPayload: Record<string, any>;
  atomicConfig: Record<string, any>;
  questions: CleanQuestion[];
}

class ImportStepError extends Error {
  messages: string[];
  backendError: boolean;
  backendResponse?: any;
  backendStatus?: number;
  constructor(messages: string[], opts: { backendError?: boolean; backendResponse?: any; backendStatus?: number } = {}) {
    super(messages[0] || "Import step failed");
    this.messages = messages;
    this.backendError = Boolean(opts.backendError);
    this.backendResponse = opts.backendResponse;
    this.backendStatus = opts.backendStatus;
  }
}

function isTruthyFlag(value: any): boolean {
  if (typeof value === "string") return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
  return Boolean(value);
}

/**
 * The Laravel exam endpoint validates instructions as objects with a
 * `content` field. The CMS form and JSON template use plain strings.
 */
function normalizeExamInstructions(value: any): Array<{ content: string }> {
  const list = Array.isArray(value) ? value : typeof value === "string" ? value.split(/\r?\n/) : [];
  const result: Array<{ content: string }> = [];
  for (const item of list) {
    const text = typeof item === "string"
      ? item
      : typeof item?.content === "string"
        ? item.content
        : "";
    const trimmed = text.trim();
    if (trimmed) result.push({ content: trimmed });
  }
  return result;
}

function backendErrorText(data: any, status: number): string {
  // Keep the full error text. The create-json page shows this to the admin, so
  // cutting it can hide the real cause of a 422.
  const fieldErrors = data?.errors && typeof data.errors === "object"
    ? (Array.isArray(data.errors) ? data.errors : Object.entries(data.errors).flatMap(([field, messages]) => {
        const values = Array.isArray(messages) ? messages : [messages];
        return values.map((message) => `${field}: ${typeof message === "string" ? message : JSON.stringify(message)}`);
      }))
      .map((message: any) => String(message))
      .filter((message: string) => message.trim())
    : [];
  const messages = [...fieldErrors];
  const text = firstText(data?.error, data?.message, data?.raw);
  if (text && !messages.some((message) => message.includes(text!))) messages.unshift(text);
  if (messages.length === 0) {
    messages.push(data !== undefined && data !== null ? JSON.stringify(data) : `status ${status}`);
  }
  return messages.join(" | ");
}

function createRefusal(errors: string[], warnings: string[]): NextResponse {
  const first = errors[0];
  const error = errors.length === 1
    ? `${first} Nothing was created.`
    : `${errors.length} problems found, so nothing was created. First: ${first}`;
  return NextResponse.json(
    {
      ok: false,
      error,
      errors: errors.slice(0, MAX_REPORTED_PROBLEMS),
      total_problems: errors.length,
      warnings,
      created_exams: [],
      total_exams_created: 0,
      total_questions_created: 0,
    },
    { status: 422 }
  );
}

/** Deletes exams and questions created by a failed import. Returns what could not be removed. */
async function rollbackCreated(
  baseApi: string,
  headers: HeadersInit,
  created: { examId: number; questionIds: number[] }[]
): Promise<string[]> {
  const notRemoved: string[] = [];
  for (const entry of [...created].reverse()) {
    for (const qId of entry.questionIds) {
      try {
        const res = await fetch(`${baseApi}/api/v1/questions/${qId}`, { method: "DELETE", headers });
        if (!res.ok && res.status !== 404) notRemoved.push(`question ${qId}`);
      } catch {
        notRemoved.push(`question ${qId}`);
      }
    }
    try {
      const res = await fetch(`${baseApi}/api/v1/exams/${entry.examId}`, { method: "DELETE", headers });
      if (!res.ok && res.status !== 404) notRemoved.push(`exam ${entry.examId}`);
    } catch {
      notRemoved.push(`exam ${entry.examId}`);
    }
  }
  return notRemoved;
}

/**
 * POST /admin/exams/apply-update
 * Updates existing exams and questions matching by ID or title.
 */
export async function handleExamApplyUpdate(
  request: NextRequest,
  backendUrl: string,
  rawAuthHeader: string | null,
  targetExamId?: number
): Promise<NextResponse> {
  try {
    const authHeader = resolveAuthHeader(request, rawAuthHeader);
    const parsedJson = await parseUploadedJson(request);
    const examsToUpdate = extractExamsList(parsedJson);

    if (examsToUpdate.length === 0) {
      return NextResponse.json(
        { ok: false, error: "No valid exam definitions found in JSON file." },
        { status: 400 }
      );
    }

    const baseApi = backendUrl.replace(/\/api\/?$/, "");
    const headers: HeadersInit = {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-Requested-With": "XMLHttpRequest",
      Authorization: authHeader,
    };

    let updatedExamsCount = 0;
    let updatedQuestionsCount = 0;

    for (const examItem of examsToUpdate) {
      // If targetExamId is provided, force it. Otherwise use ID from JSON.
      const examId = targetExamId || examItem.id;
      if (!examId) {
        return NextResponse.json(
          { ok: false, error: "Exam ID missing." },
          { status: 400 }
        );
      }
      
      // 1. Verify exam exists
      const getRes = await fetch(`${baseApi}/api/v1/exams/${examId}`, { headers });
      if (!getRes.ok) {
        return NextResponse.json(
          { ok: false, error: `Exam with ID ${examId} not found.` },
          { status: 404 }
        );
      }

      const updatePayload: any = {
        exam_title: examItem.exam_title || examItem.title,
        description: examItem.description,
        category_id: examItem.category_id ? Number(examItem.category_id) : undefined,
        department_id: examItem.department_id !== undefined ? (examItem.department_id ? Number(examItem.department_id) : null) : undefined,
        total_time: examItem.total_time ? Number(examItem.total_time) : undefined,
        passing_percentage: examItem.passing_percentage ? Number(examItem.passing_percentage) : undefined,
        audience: examItem.audience,
        is_active: examItem.is_active !== undefined ? Boolean(examItem.is_active) : undefined,
        academic_year: examItem.academic_year,
        exam_mode: null,
        category: null,
        department: null,
      };

      const updateRes = await fetch(`${baseApi}/api/v1/exams/${examId}`, {
        method: "PUT",
        headers,
        body: JSON.stringify(updatePayload),
      });

      if (updateRes.ok) {
        updatedExamsCount++;
      } else {
        throw new Error(`Failed to update exam ${examId}`);
      }

      // Update questions if present
      const questions = normalizeQuestions(examItem.questions || examItem.exam_questions || []);
      for (const q of questions) {
        if (q.id) {
          try {
            // Verify question exists within exam?
            // This would require fetching all questions of the exam first.
            // Assuming the JSON provides correct question IDs for this exam.
            const qUpdateRes = await fetch(`${baseApi}/api/v1/questions/${q.id}`, {
              method: "PUT",
              headers,
              body: JSON.stringify({
                question_text: q.question_text,
                explanation: q.explanation,
                points: q.points,
                ...questionMetadataPayload(q),
                options: q.options.map((o) => ({
                  id: o.id,
                  option_text: o.option_text,
                  is_correct: o.is_correct ? 1 : 0,
                })),
              }),
            });
            if (qUpdateRes.ok) updatedQuestionsCount++;
          } catch {
            /* ignore individual question error */
          }
        }
      }
    }

    return NextResponse.json({
      ok: true,
      success: true,
      message: `Updated ${updatedExamsCount} exam(s) and ${updatedQuestionsCount} question(s).`,
      updated_exams: updatedExamsCount,
      updated_questions: updatedQuestionsCount,
    });
  } catch (error: any) {
    console.error("[API Apply Update] Error:", error.message);
    return NextResponse.json(
      { ok: false, error: "Failed to update exams: " + error.message },
      { status: 400 }
    );
  }
}

/**
 * POST /admin/exams/preview-update
 * Returns a summary of changes before applying.
 */
export async function handleExamPreviewUpdate(request: NextRequest): Promise<NextResponse> {
  try {
    const parsedJson = await parseUploadedJson(request);
    const examsList = extractExamsList(parsedJson);

    const totalQuestions = examsList.reduce(
      (sum, e) => sum + (e.questions?.length || e.exam_questions?.length || 0),
      0
    );

    return NextResponse.json({
      ok: true,
      success: true,
      total_exams: examsList.length,
      total_questions: totalQuestions,
      preview: examsList.map((e) => ({
        id: e.id,
        exam_title: e.exam_title || e.title,
        questions_count: e.questions?.length || e.exam_questions?.length || 0,
      })),
    });
  } catch (error: any) {
    return NextResponse.json(
      { ok: false, error: "Failed to preview update: " + error.message },
      { status: 400 }
    );
  }
}

/**
 * POST /admin/exams/validate-json or /exams/validate-json
 * Validates uploaded JSON before creating new exams, auditing question completeness and metadata.
 */
/**
 * Asks the backend's validate-json for its curriculum_audit (course → chapter
 * → topic → subtopic check, department membership, one-exam-one-course).
 * Returns null when the backend can't be reached or has no audit.
 */
async function fetchBackendCurriculumAudit(
  backendUrl: string,
  authHeader: string,
  parsedJson: any,
  departmentId: unknown,
  courseId: unknown
): Promise<any | null> {
  try {
    const baseApi = backendUrl.replace(/\/api\/?$/, "");
    const exam = extractExamsList(parsedJson)[0] || {};
    const questions = Array.isArray(exam?.questions)
      ? exam.questions
      : Array.isArray(parsedJson?.questions) ? parsedJson.questions : [];
    const dept = Number(departmentId) > 0 ? Number(departmentId) : null;
    const course = Number(courseId) > 0 ? Number(courseId) : null;
    const res = await fetch(`${baseApi}/api/v1/admin/exams/validate-json`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
        Authorization: authHeader,
      },
      body: JSON.stringify({
        exam: { ...exam, questions: undefined, department_id: dept, course_id: course },
        questions,
        department_id: dept,
        course_id: course,
      }),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    return data?.curriculum_audit ?? null;
  } catch {
    return null;
  }
}

export async function handleExamValidateJson(
  request: NextRequest,
  backendUrl?: string,
  rawAuthHeader?: string | null
): Promise<NextResponse> {
  try {
    const { parsed: parsedJson, config: formConfig } = await parseUploadedPayload(request);
    const examsToValidate = extractExamsList(parsedJson);

    if (examsToValidate.length === 0) {
      return NextResponse.json({
        valid: false,
        ok: false,
        errors: ["No valid exam definitions found in JSON file. Ensure your JSON contains an exam object or array of exams."],
        warnings: [],
      }, { status: 200 });
    }

    const primaryExam = examsToValidate[0] || {};
    const detectedTitle = primaryExam.exam_title || primaryExam.title || primaryExam.name || "";
    const detectedDesc = primaryExam.description || "";
    const rawDuration = primaryExam.total_time ?? primaryExam.duration_minutes ?? null;
    const detectedTotalTime = rawDuration ? Number(rawDuration) : null;
    const detectedCategoryId = primaryExam.category_id ? Number(primaryExam.category_id) : null;
    const detectedDepartmentId = primaryExam.department_id ? Number(primaryExam.department_id) : null;
    const detectedCourseId = primaryExam.course_id ? Number(primaryExam.course_id) : null;
    const detectedPassingPercentage = primaryExam.passing_percentage !== undefined ? Number(primaryExam.passing_percentage) : 50;
    const detectedAcademicYear = primaryExam.academic_year || null;
    const detectedIsPremium = Boolean(primaryExam.is_premium || primaryExam.audience === "premium");
    const detectedDatabaseId = primaryExam.database_id || primaryExam.id || null;
    const detectedExternalId = primaryExam.external_id || null;
    const detectedInstructions = primaryExam.instructions || [];

    const detectedMetadata = {
      exam_title: detectedTitle,
      description: detectedDesc,
      total_time: detectedTotalTime,
      category_id: detectedCategoryId,
      department_id: detectedDepartmentId,
      course_id: detectedCourseId,
      passing_percentage: detectedPassingPercentage,
      academic_year: detectedAcademicYear,
      is_premium: detectedIsPremium,
      audience: detectedIsPremium ? "premium" : "public",
      instructions: detectedInstructions,
      database_id: detectedDatabaseId,
      external_id: detectedExternalId,
    };

    const errors: string[] = [];
    const warnings: string[] = [];
    let operation = "create_new";

    if (detectedDatabaseId) {
      operation = "update_existing";
      warnings.push(`File contains existing database ID (${detectedDatabaseId}). In 'Create New Exam' mode, a new ID will be generated to avoid overwriting.`);
    }

    let missingExplanationCount = 0;
    let missingCorrectAnswerCount = 0;
    let emptyOptionsCount = 0;
    let totalMarks = 0;
    let totalQuestions = 0;
    const auditIssues: string[] = [];
    const examSummaries: any[] = [];
    let firstExamQuestions: CleanQuestion[] = [];
    const multiExam = examsToValidate.length > 1;

    // Validate every exam in the file, not only the first one.
    examsToValidate.forEach((exam: any, examIndex: number) => {
      const examTitle = exam?.exam_title || exam?.title || exam?.name || "";
      const label = multiExam ? `Exam #${examIndex + 1}${examTitle ? ` (${examTitle})` : ""}: ` : "";
      const rawQuestions =
        exam?.questions ||
        exam?.exam_questions ||
        (!multiExam && Array.isArray(parsedJson?.questions) ? parsedJson.questions : []);
      const normalizedQuestions = normalizeQuestions(rawQuestions);
      const examErrors: string[] = [];
      const examWarnings: string[] = [];
      let examMarks = 0;

      const rawCategoryId = Number(exam?.category_id);
      const hasCategory = Number.isFinite(rawCategoryId) && rawCategoryId > 0;
      if (!hasCategory) {
        if (multiExam) {
          const msg = `${label}has no valid exam category (category_id is missing or 0). A multi-exam file must give each exam its own category_id; the form category is used only for a single-exam file.`;
          errors.push(msg);
          examErrors.push(msg);
        } else {
          const msg = "This file has no exam category (category_id is missing or 0). Select one on the Configure step; your choice replaces it.";
          warnings.push(msg);
          examWarnings.push(msg);
        }
      }

      if (Array.isArray(rawQuestions) && normalizedQuestions.length < rawQuestions.length) {
        const dropped = rawQuestions.length - normalizedQuestions.length;
        const msg = `${label}${dropped} question(s) have missing or empty question text and cannot be imported.`;
        errors.push(msg);
        examErrors.push(msg);
      }

      const examDbId = exam?.database_id || exam?.id || null;
      if (examDbId && multiExam) {
        const msg = `Exam #${examIndex + 1}: Contains existing database ID (${examDbId}). A new ID will be generated on create.`;
        examWarnings.push(msg);
        warnings.push(msg);
      }

      if (normalizedQuestions.length === 0) {
        const msg = `${label}No questions found in uploaded JSON. Ensure questions are defined in a 'questions' array.`;
        errors.push(msg);
        examErrors.push(msg);
      } else {
        normalizedQuestions.forEach((q, idx) => {
          const qNum = idx + 1;
          const qPoints = q.points || 1;
          examMarks += qPoints;
          totalMarks += qPoints;

          if (!q.question_text || !q.question_text.trim()) {
            const msg = `${label}Question #${qNum}: Missing question text`;
            errors.push(msg);
            examErrors.push(msg);
          }

          if (!q.explanation || !q.explanation.trim()) {
            missingExplanationCount++;
            if (auditIssues.length < 50) {
              auditIssues.push(`${label}Question #${qNum}: Missing explanation`);
            }
          }

          const opts = q.options || [];
          const rawQuestion = rawQuestions?.[idx]?.question || rawQuestions?.[idx] || {};
          const explicitType = String(rawQuestion.question_type || rawQuestion.type || q.question_type || "multiple_choice").trim().toLowerCase();
          const isChoiceQuestion = ["multiple_choice", "single_choice", "mcq", "true_false", "multiple_select"].includes(explicitType);

          if (opts.length < 2) {
            emptyOptionsCount++;
            const issue = `${label}Question #${qNum}: Has only ${opts.length} option(s) (minimum 2 required for choice questions)`;
            if (auditIssues.length < 50) auditIssues.push(issue);
            if (isChoiceQuestion) {
              errors.push(issue);
              examErrors.push(issue);
            }
          }

          if (isChoiceQuestion && opts.some((option) => !String(option.option_text || "").trim())) {
            const issue = `${label}Question #${qNum}: One or more answer options have empty text.`;
            errors.push(issue);
            examErrors.push(issue);
          }

          const correctOpts = opts.filter((o) => o.is_correct);
          if (isChoiceQuestion && correctOpts.length === 0) {
            missingCorrectAnswerCount++;
            const issue = `${label}Question #${qNum}: No option is marked as correct`;
            if (auditIssues.length < 50) auditIssues.push(issue);
            errors.push(issue);
            examErrors.push(issue);
          } else if (isChoiceQuestion && correctOpts.length > 1 && explicitType !== "multiple_select") {
            const issue = `${label}Question #${qNum}: ${correctOpts.length} options are marked correct; only one is allowed for ${explicitType} questions.`;
            errors.push(issue);
            examErrors.push(issue);
          }
        });
      }

      totalQuestions += normalizedQuestions.length;
      if (examIndex === 0) firstExamQuestions = normalizedQuestions;

      examSummaries.push({
        index: examIndex + 1,
        title: examTitle || `Exam #${examIndex + 1}`,
        questions_count: normalizedQuestions.length,
        total_marks: examMarks,
        department_id: exam?.department_id || null,
        course_id: exam?.course_id || null,
        category_id: exam?.category_id || null,
        total_time: exam?.total_time || 60,
        valid: examErrors.length === 0,
        errors: examErrors,
        warnings: examWarnings,
      });
    });

    // The backend curriculum audit reads one exam only. For a multi-exam file,
    // check every exam here, before anything is created.
    let multiCurriculumChecked = false;
    if (multiExam && backendUrl) {
      const authHeader = resolveAuthHeader(request, rawAuthHeader ?? null);
      const baseApi = backendUrl.replace(/\/api\/?$/, "");
      const headers: HeadersInit = {
        Accept: "application/json",
        "X-Requested-With": "XMLHttpRequest",
        ...(authHeader ? { Authorization: authHeader } : {}),
      };
      const indexes = new Map<number, Awaited<ReturnType<typeof loadCurriculumIndex>>>();

      for (let examIndex = 0; examIndex < examsToValidate.length; examIndex++) {
        const exam = examsToValidate[examIndex];
        const summary = examSummaries[examIndex];
        const label = `Exam #${examIndex + 1}${summary?.title ? ` (${summary.title})` : ""}`;
        const questions = normalizeQuestions(examQuestionRecords(exam));
        const deptId = Number(exam?.department_id) > 0 ? Number(exam.department_id) : null;
        const examCourse = Number(exam?.course_id) > 0 ? Number(exam.course_id) : null;
        const addError = (msg: string) => {
          errors.push(`${label}: ${msg}`);
          summary?.errors.push(`${label}: ${msg}`);
          if (summary) summary.valid = false;
        };

        if (!deptId) {
          if (examCourse || questions.some((q) => hasPlacement(q))) {
            const msg = "has curriculum ids but no department_id, so its places cannot be checked.";
            errors.push(`${label}: ${msg}`);
            summary?.errors.push(`${label}: ${msg}`);
            if (summary) summary.valid = false;
          }
          continue;
        }

        multiCurriculumChecked = true;
        if (!indexes.has(deptId)) {
          indexes.set(deptId, await loadCurriculumIndex(baseApi, headers, deptId));
        }
        const curriculum = indexes.get(deptId);
        if (!curriculum) {
          addError(`could not load the curriculum of department ${deptId}, so its places were not checked.`);
          continue;
        }

        if (examCourse && !curriculum.courses.has(examCourse)) {
          addError(`course ${examCourse} is not in this department's curriculum.`);
        }

        questions.forEach((q, qIndex) => {
          const problems = placementProblems(q, curriculum);
          for (const problem of problems) {
            addError(`question ${qIndex + 1}: ${problem}.`);
          }
          if (problems.length === 0) Object.assign(q, resolvePlacement(q, curriculum));
        });

        // With no exam course, use the one course every mapped question shares.
        let courseId = examCourse;
        if (!courseId) {
          const mappedCourses = new Set(questions.map((q) => q.course_id).filter((c): c is number => Boolean(c)));
          if (mappedCourses.size === 1) courseId = Array.from(mappedCourses)[0];
        }
        if (summary) summary.course_id = courseId;
        if (courseId) {
          questions.forEach((q, qIndex) => {
            if (q.course_id && q.course_id !== courseId) {
              addError(`question ${qIndex + 1}: mapped to course ${q.course_id}, but the exam is assigned to course ${courseId}.`);
            }
          });
        }
      }
    }

    const questionsPreview = firstExamQuestions.slice(0, 5).map((q, idx) => ({
      index: idx + 1,
      question_text: q.question_text,
      points: q.points || 1,
      difficulty: q.difficulty || "medium",
      question_type: q.question_type || "multiple_choice",
      explanation: q.explanation || "",
      options: q.options.map((o) => ({
        option_text: o.option_text,
        is_correct: o.is_correct,
      })),
    }));

    // Curriculum mapping check, done by the backend (the source of truth for
    // the curriculum). Uses the department/course picked in the form when
    // given, else the file's own. Single-exam files only.
    let curriculumAudit: any = null;
    if (backendUrl && examsToValidate.length === 1) {
      curriculumAudit = await fetchBackendCurriculumAudit(
        backendUrl,
        resolveAuthHeader(request, rawAuthHeader ?? null),
        parsedJson,
        formConfig.department_id ?? detectedDepartmentId,
        formConfig.course_id ?? detectedCourseId
      );
      if (curriculumAudit) {
        for (const msg of curriculumAudit.exam_errors || []) errors.push(String(msg));
        for (const issue of curriculumAudit.issues || []) {
          for (const msg of issue.errors || []) errors.push(`Question #${issue.number}: ${msg}`);
        }
      } else {
        warnings.push("Couldn't run the curriculum mapping check on the server; it will run again when the exam is created.");
      }
    }

    const isValid = errors.length === 0;

    return NextResponse.json({
      curriculum_audit: curriculumAudit,
      valid: isValid,
      ok: isValid,
      success: isValid,
      schema_version: parsedJson?.schema_version || "1.0",
      operation,
      errors,
      warnings,
      detected_metadata: detectedMetadata,
      question_audit: {
        total_questions: totalQuestions,
        total_marks: totalMarks,
        missing_explanation_count: missingExplanationCount,
        missing_correct_answer_count: missingCorrectAnswerCount,
        empty_options_count: emptyOptionsCount,
        issues: auditIssues,
      },
      questions_preview: questionsPreview,
      total_exams: examsToValidate.length,
      curriculum_checked: multiCurriculumChecked || Boolean(curriculumAudit),
      total_questions: totalQuestions,
      total_marks: totalMarks,
      exams: examSummaries,
    }, { status: 200 });
  } catch (error: any) {
    return NextResponse.json({
      valid: false,
      ok: false,
      errors: [error.message || "Failed to parse JSON file"],
      warnings: [],
    }, { status: 200 });
  }
}

/**
 * Shared check for the department re-import: every exam and question id in
 * the file must already belong to the target department.
 */
async function checkDepartmentFile(
  examsList: any[],
  baseApi: string,
  headers: HeadersInit,
  targetDeptId: number
): Promise<{ snapshot: DepartmentSnapshot } | { response: NextResponse }> {
  for (const exam of examsList) {
    const examDeptId = exam.department_id ? Number(exam.department_id) : null;
    if (examDeptId !== null && examDeptId !== targetDeptId) {
      return {
        response: NextResponse.json(
          {
            ok: false,
            error: `Department mismatch: Uploaded file contains exams belonging to department ID ${examDeptId}, but target department is ID ${targetDeptId}. Never silently import another department's records.`,
          },
          { status: 422 }
        ),
      };
    }
  }

  const snapshot = await loadDepartmentSnapshot(baseApi, headers, targetDeptId);
  if (!snapshot) {
    return {
      response: NextResponse.json(
        {
          ok: false,
          error: `Couldn't load the current exams of department ${targetDeptId}, so the file could not be checked and nothing was changed. Please try again.`,
        },
        { status: 502 }
      ),
    };
  }

  const problems = findOwnershipProblems(examsList, snapshot);
  if (problems.length > 0) {
    return {
      response: NextResponse.json(
        {
          ok: false,
          error: `This file has ${problems.length} exam or question id(s) that are not in this department, so nothing was changed. First: ${problems[0].message} Export the department again and edit that file.`,
          foreign_records: problems.slice(0, 100),
          total_foreign_records: problems.length,
        },
        { status: 422 }
      ),
    };
  }

  return { snapshot };
}

/** Stored question in the same normalized shape as an uploaded one. */
function storedQuestion(raw: any): CleanQuestion | null {
  return normalizeQuestions([raw])[0] || null;
}

/** Raw uploaded question records, in the same order as normalizeQuestions keeps them. */
function keptRawQuestions(exam: any): any[] {
  return examQuestionRecords(exam).filter((q: any) => Boolean(q?.question_text || q?.text || q?.title));
}

/**
 * POST /admin/departments/{id}/exams/preview-import
 * Validates department-level exam JSON re-import and computes detailed change set.
 */
export async function handleDepartmentExamPreview(
  request: NextRequest,
  backendUrl: string,
  rawAuthHeader: string | null,
  targetDeptId: number
): Promise<NextResponse> {
  try {
    const authHeader = resolveAuthHeader(request, rawAuthHeader);
    const { parsed: parsedJson } = await parseUploadedPayload(request);
    const examsList = extractExamsList(parsedJson);

    if (examsList.length === 0) {
      return NextResponse.json(
        { ok: false, error: "No valid exam definitions found in JSON file." },
        { status: 400 }
      );
    }

    const baseApi = backendUrl.replace(/\/api\/?$/, "");
    const headers: HeadersInit = {
      Accept: "application/json",
      "X-Requested-With": "XMLHttpRequest",
      ...(authHeader ? { Authorization: authHeader } : {}),
    };

    const check = await checkDepartmentFile(examsList, baseApi, headers, targetDeptId);
    if ("response" in check) return check.response;
    const { snapshot } = check;

    const curriculum = examsList.some((e) => normalizeQuestions(examQuestionRecords(e)).some((q) => hasPlacement(q)))
      ? await loadCurriculumIndex(baseApi, headers, targetDeptId)
      : null;

    let existingExamsMatched = 0;
    let examsWithChanges = 0;
    let questionsDetected = 0;
    let existingQuestionsMatched = 0;
    let questionsWithChanges = 0;
    let unchangedQuestions = 0;
    let questionsWithWordingChanges = 0;
    let questionsWithUpdatedAnswers = 0;
    let explanationsAdded = 0;
    let explanationsImproved = 0;
    let curriculumMappingsUpdated = 0;
    let changedOptions = 0;
    let manualReviewRequired = 0;
    let unknownRecords = 0;
    let missingRecords = 0;

    const questionComparisons: any[] = [];
    const curriculumProblems: string[] = [];

    examsList.forEach((exam, examIndex) => {
      const examId = recordId(exam);
      const matchedExam = examId ? snapshot.exams.get(examId) : undefined;
      if (matchedExam) {
        existingExamsMatched++;
        if (Object.keys(changedExamFields(matchedExam, exam)).length > 0) examsWithChanges++;
      } else {
        // No id: this exam is not in the database yet and will not be updated.
        unknownRecords++;
        manualReviewRequired++;
      }

      const normalized = normalizeQuestions(examQuestionRecords(exam));
      const rawKept = keptRawQuestions(exam);
      questionsDetected += normalized.length;

      normalized.forEach((q, qIndex) => {
        if (curriculum && hasPlacement(q)) {
          for (const problem of placementProblems(q, curriculum)) {
            curriculumProblems.push(`Exam ${examIndex + 1}, question ${qIndex + 1}: ${problem}.`);
          }
        }

        const stored = q.id ? snapshot.questions.get(q.id) : undefined;
        if (!stored) {
          unknownRecords++;
          manualReviewRequired++;
          return;
        }
        existingQuestionsMatched++;
        const old = storedQuestion(stored.question);
        if (!old) return;
        const diff = diffQuestion(old, q, rawKept[qIndex], stored.question);
        if (!diff.any) {
          unchangedQuestions++;
          return;
        }
        questionsWithChanges++;
        if (diff.text_changed) questionsWithWordingChanges++;
        if (diff.answer_changed) questionsWithUpdatedAnswers++;
        if (diff.options_changed) changedOptions++;
        if (diff.explanation === "added") explanationsAdded++;
        if (diff.explanation === "improved") explanationsImproved++;
        if (diff.curriculum_changed) curriculumMappingsUpdated++;

        questionComparisons.push({
          question_id: q.id,
          exam_id: examId,
          previous_text: old.question_text,
          updated_text: q.question_text,
          previous_explanation: old.explanation || "",
          updated_explanation: q.explanation || "",
          changes_detected: {
            text_changed: diff.text_changed,
            answer_changed: diff.answer_changed,
            options_changed: diff.options_changed,
            explanation_updated: diff.explanation !== null,
            curriculum_changed: diff.curriculum_changed,
            metadata_changed: diff.metadata_changed,
          },
        });
      });
    });

    // Stored questions of the uploaded exams that the file leaves out.
    examsList.forEach((exam) => {
      const examId = recordId(exam);
      const stored = examId ? snapshot.exams.get(examId) : undefined;
      if (!stored) return;
      const uploadedIds = new Set(examQuestionRecords(exam).map((q: any) => recordId(q)).filter(Boolean));
      examQuestionRecords(stored).forEach((q: any) => {
        const qId = recordId(q);
        if (qId && !uploadedIds.has(qId)) missingRecords++;
      });
    });

    if (curriculumProblems.length > 0) manualReviewRequired += curriculumProblems.length;

    return NextResponse.json({
      ok: true,
      success: true,
      department_id: targetDeptId,
      summary: {
        exams_detected: examsList.length,
        existing_exams_matched: existingExamsMatched,
        exams_with_changes: examsWithChanges,
        questions_detected: questionsDetected,
        existing_questions_matched: existingQuestionsMatched,
        questions_with_changes: questionsWithChanges,
        unchanged_questions: unchangedQuestions,
        questions_with_wording_changes: questionsWithWordingChanges,
        questions_with_updated_answers: questionsWithUpdatedAnswers,
        explanations_added: explanationsAdded,
        explanations_improved: explanationsImproved,
        curriculum_mappings_updated: curriculumMappingsUpdated,
        changed_options: changedOptions,
        manual_review_required: manualReviewRequired,
        unknown_records: unknownRecords,
        missing_records: missingRecords,
        curriculum_problems: curriculumProblems.length,
      },
      curriculum_problems: curriculumProblems.slice(0, 50),
      curriculum_checked: Boolean(curriculum),
      question_comparisons: questionComparisons.slice(0, 50), // Sample for preview
    }, { status: 200 });
  } catch (error: any) {
    console.error("[Department Preview] Error:", error.message);
    return NextResponse.json(
      { ok: false, error: "Failed to preview department import: " + error.message },
      { status: 400 }
    );
  }
}

/**
 * POST /admin/departments/{id}/exams/apply-import
 * Updates only the exams and questions that are already stored in the target
 * department, and only the ones the file actually changes.
 */
export async function handleDepartmentExamApply(
  request: NextRequest,
  backendUrl: string,
  rawAuthHeader: string | null,
  targetDeptId: number
): Promise<NextResponse> {
  try {
    const authHeader = resolveAuthHeader(request, rawAuthHeader);
    const { parsed: parsedJson } = await parseUploadedPayload(request);
    const examsList = extractExamsList(parsedJson);

    if (examsList.length === 0) {
      return NextResponse.json(
        { ok: false, error: "No valid exam definitions found in JSON file." },
        { status: 400 }
      );
    }

    const baseApi = backendUrl.replace(/\/api\/?$/, "");
    const headers: HeadersInit = {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-Requested-With": "XMLHttpRequest",
      ...(authHeader ? { Authorization: authHeader } : {}),
    };

    const check = await checkDepartmentFile(examsList, baseApi, headers, targetDeptId);
    if ("response" in check) return check.response;
    const { snapshot } = check;

    // Curriculum places must belong to this department before anything is written.
    const needsCurriculum = examsList.some((e) => normalizeQuestions(examQuestionRecords(e)).some((q) => hasPlacement(q)));
    let curriculum: Awaited<ReturnType<typeof loadCurriculumIndex>> = null;
    if (needsCurriculum) {
      curriculum = await loadCurriculumIndex(baseApi, headers, targetDeptId);
      if (!curriculum) {
        return NextResponse.json(
          { ok: false, error: `Couldn't load the curriculum of department ${targetDeptId} to check the questions' places, so nothing was changed.` },
          { status: 502 }
        );
      }
      const problems: string[] = [];
      const curriculumIndex = curriculum;
      examsList.forEach((exam, examIndex) => {
        normalizeQuestions(examQuestionRecords(exam)).forEach((q, qIndex) => {
          for (const problem of placementProblems(q, curriculumIndex)) {
            problems.push(`Exam ${examIndex + 1}, question ${qIndex + 1}: ${problem}.`);
          }
        });
      });
      if (problems.length > 0) {
        return NextResponse.json(
          {
            ok: false,
            error: `${problems.length} curriculum place(s) in this file don't fit this department, so nothing was changed. First: ${problems[0]}`,
            errors: problems.slice(0, 100),
          },
          { status: 422 }
        );
      }
    }

    let examsUpdated = 0;
    let questionsUpdated = 0;
    let answersCorrected = 0;
    let explanationsAdded = 0;
    let explanationsImproved = 0;
    let curriculumMappingsUpdated = 0;
    let unchangedQuestions = 0;
    let skippedQuestions = 0;
    let failedUpdates = 0;
    let manualReviewRequired = 0;
    const failures: string[] = [];
    let questionsDetected = 0;

    for (const examItem of examsList) {
      const examId = recordId(examItem);
      const storedExam = examId ? snapshot.exams.get(examId) : undefined;
      const examLabel = String(examItem.exam_title || examItem.title || (examId ? `exam ${examId}` : "an exam without id"));

      if (!examId || !storedExam) {
        manualReviewRequired++;
      } else {
        const examChanges = changedExamFields(storedExam, examItem);
        if (Object.keys(examChanges).length > 0) {
          try {
            const updateRes = await fetch(`${baseApi}/api/v1/exams/${examId}`, {
              method: "PUT",
              headers,
              body: JSON.stringify({ ...examChanges, department_id: targetDeptId }),
            });
            if (updateRes.ok) {
              examsUpdated++;
            } else {
              failedUpdates++;
              const data = await updateRes.json().catch(() => ({}));
              failures.push(`${examLabel}: exam details not saved (${data?.message || `status ${updateRes.status}`}).`);
            }
          } catch (err: any) {
            failedUpdates++;
            failures.push(`${examLabel}: exam details not saved (${err?.message || "request failed"}).`);
          }
        }
      }

      const questions = normalizeQuestions(examQuestionRecords(examItem));
      const rawKept = keptRawQuestions(examItem);
      questionsDetected += questions.length;

      for (let qIndex = 0; qIndex < questions.length; qIndex++) {
        const q = questions[qIndex];
        // Fill the parents a file leaves out, so all four curriculum ids are saved.
        if (curriculum) Object.assign(q, resolvePlacement(q, curriculum));
        const stored = q.id ? snapshot.questions.get(q.id) : undefined;
        if (!stored) {
          skippedQuestions++;
          continue;
        }
        const old = storedQuestion(stored.question);
        const diff = old ? diffQuestion(old, q, rawKept[qIndex], stored.question) : null;
        if (diff && !diff.any) {
          unchangedQuestions++;
          continue;
        }

        const qPayload: any = {
          question_text: q.question_text,
          points: q.points || 1,
          department_id: targetDeptId,
          ...questionMetadataPayload(q),
        };
        if (normalizedText(q.explanation)) qPayload.explanation = q.explanation;
        // Only send options when they changed, so option ids (and the
        // students' saved answers that point at them) stay intact.
        if (!diff || diff.options_changed) {
          qPayload.options = q.options.map((o) => ({
            ...(o.id ? { id: o.id } : {}),
            ...(o.option_label ? { option_label: o.option_label } : {}),
            option_text: o.option_text,
            is_correct: o.is_correct ? 1 : 0,
          }));
        }

        try {
          const qRes = await fetch(`${baseApi}/api/v1/questions/${q.id}`, {
            method: "PUT",
            headers,
            body: JSON.stringify(qPayload),
          });

          if (qRes.ok) {
            questionsUpdated++;
            if (diff?.answer_changed) answersCorrected++;
            if (diff?.explanation === "added") explanationsAdded++;
            if (diff?.explanation === "improved") explanationsImproved++;
            if (diff?.curriculum_changed) curriculumMappingsUpdated++;
          } else {
            failedUpdates++;
            const data = await qRes.json().catch(() => ({}));
            const fieldErrors = data?.errors && typeof data.errors === "object" ? Object.values(data.errors).flat() : [];
            failures.push(`${examLabel}, question ${qIndex + 1} (id ${q.id}): not saved (${fieldErrors[0] || data?.message || `status ${qRes.status}`}).`);
          }
        } catch (err: any) {
          failedUpdates++;
          failures.push(`${examLabel}, question ${qIndex + 1} (id ${q.id}): not saved (${err?.message || "request failed"}).`);
        }
      }
    }

    const message = failedUpdates > 0
      ? `Updated ${examsUpdated} exam(s) and ${questionsUpdated} question(s) in department ID ${targetDeptId}, but ${failedUpdates} update(s) failed.`
      : `Successfully synchronized department ID ${targetDeptId}: updated ${examsUpdated} exam(s) and ${questionsUpdated} question(s); ${unchangedQuestions} question(s) were already up to date.`;

    return NextResponse.json({
      ok: failedUpdates === 0,
      success: failedUpdates === 0,
      message,
      failures: failures.slice(0, 100),
      metrics: {
        department_id: targetDeptId,
        exams_detected: examsList.length,
        exams_updated: examsUpdated,
        questions_detected: questionsDetected,
        questions_updated: questionsUpdated,
        answers_corrected: answersCorrected,
        explanations_added: explanationsAdded,
        explanations_improved: explanationsImproved,
        curriculum_mappings_updated: curriculumMappingsUpdated,
        unchanged_questions: unchangedQuestions,
        skipped_questions: skippedQuestions,
        failed_updates: failedUpdates,
        manual_review_required: manualReviewRequired,
      },
    }, { status: 200 });
  } catch (error: any) {
    console.error("[Department Apply] Error:", error.message);
    return NextResponse.json(
      { ok: false, error: "Failed to apply department import: " + error.message },
      { status: 400 }
    );
  }
}
