import { NextRequest, NextResponse } from "next/server";
import { adminTokenStore } from "@/lib/admin-token-store";

function resolveAuthHeader(request: NextRequest, authHeader?: string | null): string {
  if (authHeader && authHeader.trim().length > 10) return authHeader;
  const headerFromReq = request.headers.get("authorization") || request.headers.get("Authorization");
  if (headerFromReq && headerFromReq.trim().length > 10) return headerFromReq;
  return adminTokenStore.getAuthHeader();
}

interface CleanOption {
  id?: number;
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
    const lowerDomain = q.knowledge_domain.toLowerCase();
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
      id: opt?.id,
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
        bloom_level: firstText(q.bloom_level, q.bloom_taxonomy, q.bloomLevel, q.bloom),
        knowledge_domain: firstText(q.knowledge_domain, q.domain, q.knowledgeDomain),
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
      "is_active", "is_premium", "audience", "password", "instructions"
    ]) {
      const val = formData.get(key);
      if (val !== null && val !== undefined && val !== "") {
        config[key] = val;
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

    const createdResults: any[] = [];
    let totalQuestionsCreated = 0;
    let totalCalculatedMarks = 0;

    // In a single-exam file the admin form may override the exam values.
    // In a multi-exam file each exam keeps its own values from the file.
    const useConfigOverrides = examsToCreate.length === 1;
    const cfg: Record<string, any> = useConfigOverrides ? config : {};

    // Multi-exam files: delegate to the backend create-many endpoint so all
    // exams are created in one transaction with full rollback on failure.
    if (examsToCreate.length > 1) {
      const multiRes = await fetch(`${baseApi}/api/v1/admin/exams/create-many`, {
        method: "POST",
        headers,
        body: JSON.stringify({ exams: examsToCreate }),
      });

      if (!multiRes.ok) {
        const errData = await multiRes.json().catch(() => ({}));
        throw new Error(
          errData.message || errData.error || `Failed to create exams (status ${multiRes.status})`
        );
      }

      const multiData = await multiRes.json();
      const createdResults = (multiData.exams || []).map((e: any) => ({
        id: e.exam_id,
        exam_title: e.exam_title,
        questions_count: e.total_questions_created,
      }));

      return NextResponse.json(
        {
          ok: true,
          success: true,
          message: `Successfully created ${multiData.total_exams_created} exam(s) with ${multiData.total_questions_created} question(s).`,
          created_exams: createdResults,
          exam_id: createdResults[0]?.id || null,
          total_exams_created: multiData.total_exams_created,
          total_questions_created: multiData.total_questions_created,
          total_marks: multiData.total_marks,
        },
        { status: 201 }
      );
    }

    for (const examItem of examsToCreate) {
      const examTitle = (cfg.exam_title || examItem.exam_title || examItem.title || "").trim();
      if (!examTitle) {
        return NextResponse.json(
          { ok: false, error: "Exam title is required and cannot be empty." },
          { status: 422 }
        );
      }

      const categoryId = Number(cfg.category_id || examItem.category_id);
      if (!categoryId || isNaN(categoryId) || categoryId <= 0) {
        return NextResponse.json(
          { ok: false, error: "Exam category is required. Please select a valid category." },
          { status: 422 }
        );
      }

      const rawDuration = cfg.total_time ?? cfg.duration_minutes ?? examItem.total_time ?? examItem.duration_minutes;
      const totalTime = Number(rawDuration);
      if (!totalTime || isNaN(totalTime) || totalTime < 1) {
        return NextResponse.json(
          { ok: false, error: "Allocated examination time is required and must be at least 1 minute." },
          { status: 422 }
        );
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

      const academicYear = (cfg.academic_year || examItem.academic_year || "").trim() || null;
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

      if (password) {
        examPayload.password = password;
      }

      if (Array.isArray(cfg.instructions) && cfg.instructions.length > 0) {
        examPayload.instructions = cfg.instructions;
      } else if (Array.isArray(examItem.instructions) && examItem.instructions.length > 0) {
        examPayload.instructions = examItem.instructions;
      }

      // Normalize once so the atomic payload and the fallback both carry the
      // same canonical metadata fields (course, chapter, topic, sub-topic,
      // knowledge domain, Bloom level, answer key).
      const rawQuestions = examItem.questions || examItem.exam_questions || [];
      const questions = normalizeQuestions(rawQuestions);
      const hasMetadataToPreserve = questions.some(
        (q) =>
          q.course_id ||
          q.chapter_id ||
          q.topic_id ||
          q.sub_topic_id ||
          q.knowledge_domain ||
          q.bloom_level ||
          q.answer
      );

      // 1. Try backend atomic create-json endpoint first (DB::transaction with rollback) with a short 3s timeout.
      // Skip it when questions carry metadata: the atomic endpoint is not
      // reliable for curriculum/classification fields, while the per-question
      // path below writes every field the metadata editor writes.
      if (!hasMetadataToPreserve) try {
        const atomicController = new AbortController();
        const atomicTimer = setTimeout(() => atomicController.abort(), 3000);

        const atomicRes = await fetch(`${baseApi}/api/v1/admin/exams/create-json`, {
          method: "POST",
          headers,
          signal: atomicController.signal,
          body: JSON.stringify({
            exam: examItem,
            questions,
            config: {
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
              instructions: examPayload.instructions,
            },
          }),
        });

        clearTimeout(atomicTimer);

        if (atomicRes.ok) {
          const atomicData = await atomicRes.json();
          const atomicExamId = atomicData?.exam_id || atomicData?.data?.id || atomicData?.created_exams?.[0]?.id;
          if (atomicExamId) {
            const qCount = atomicData?.total_questions_created ?? (examItem.questions || examItem.exam_questions || []).length;
            createdResults.push({
              id: atomicExamId,
              exam_title: examTitle,
              questions_count: qCount,
            });
            totalQuestionsCreated += qCount;
            totalCalculatedMarks += (atomicData?.total_marks ?? 0);
            continue; // Next exam in loop
          }
        }
      } catch (atomicErr: any) {
        console.warn("[API Create New] Atomic backend endpoint unavailable, falling back to sequential:", atomicErr.message);
      }

      // Fallback: Create the exam via standard Laravel API
      const examRes = await fetch(`${baseApi}/api/v1/exams`, {
        method: "POST",
        headers,
        body: JSON.stringify(examPayload),
      });

      if (!examRes.ok) {
        const errData = await examRes.json().catch(() => ({}));
        throw new Error(
          errData.message || errData.error || `Failed to create exam "${examTitle}" (status ${examRes.status})`
        );
      }

      const examData = await examRes.json();
      const createdExam = examData?.data || examData;
      const newExamId = createdExam?.id;

      if (!newExamId) {
        throw new Error(`Backend did not return an ID for newly created exam "${examTitle}".`);
      }

      // 2. Create and attach questions in concurrent batches of 5 for speed
      const createdQIds: number[] = [];
      const BATCH_SIZE = 5;

      for (let i = 0; i < questions.length; i += BATCH_SIZE) {
        const batch = questions.slice(i, i + BATCH_SIZE);
        await Promise.all(
          batch.map(async (q) => {
            try {
              const qPoints = q.points || 1;
              totalCalculatedMarks += qPoints;

              const qPayload: any = {
                question_text: q.question_text,
                explanation: q.explanation || "",
                points: qPoints,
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

              if (qRes.ok) {
                const qData = await qRes.json().catch(() => null);
                const createdQ = qData?.data || qData;
                if (createdQ?.id) {
                  createdQIds.push(createdQ.id);
                  totalQuestionsCreated++;
                }
              } else {
                const errBody = await qRes.text().catch(() => "");
                console.warn(`[API Create New] Question create failed (${qRes.status}):`, errBody.slice(0, 300));
              }
            } catch (qErr: any) {
              console.warn("[API Create New] Failed to create question:", qErr.message);
            }
          })
        );
      }

      // 3. Attach questions to the exam via batch endpoint
      if (createdQIds.length > 0) {
        try {
          await fetch(`${baseApi}/api/v1/exam-questions/batch`, {
            method: "POST",
            headers,
            body: JSON.stringify({
              exam_id: newExamId,
              question_ids: createdQIds,
            }),
          });
        } catch (batchErr: any) {
          console.warn("[API Create New] Failed to batch attach questions:", batchErr.message);
        }
      }

      createdResults.push({
        id: newExamId,
        exam_title: examTitle,
        questions_count: createdQIds.length,
      });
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
export async function handleExamValidateJson(request: NextRequest): Promise<NextResponse> {
  try {
    const { parsed: parsedJson } = await parseUploadedPayload(request);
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
          if (opts.length < 2) {
            emptyOptionsCount++;
            if (auditIssues.length < 50) {
              auditIssues.push(`${label}Question #${qNum}: Has only ${opts.length} option(s) (minimum 2 recommended)`);
            }
          }

          const correctOpts = opts.filter((o) => o.is_correct);
          if (correctOpts.length === 0) {
            missingCorrectAnswerCount++;
            if (auditIssues.length < 50) {
              auditIssues.push(`${label}Question #${qNum}: No option is marked as correct`);
            }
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

    const isValid = errors.length === 0;

    return NextResponse.json({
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
    const { parsed: parsedJson, config } = await parseUploadedPayload(request);
    const examsList = extractExamsList(parsedJson);

    if (examsList.length === 0) {
      return NextResponse.json(
        { ok: false, error: "No valid exam definitions found in JSON file." },
        { status: 400 }
      );
    }

    // Validate department ID consistency
    for (const exam of examsList) {
      const examDeptId = exam.department_id ? Number(exam.department_id) : null;
      if (examDeptId !== null && examDeptId !== targetDeptId) {
        return NextResponse.json(
          {
            ok: false,
            error: `Department mismatch: Uploaded file contains exams belonging to department ID ${examDeptId}, but target department is ID ${targetDeptId}. Never silently import another department's records.`,
          },
          { status: 422 }
        );
      }
    }

    // Fetch existing department exams from backend to compare
    const baseApi = backendUrl.replace(/\/api\/?$/, "");
    const headers: HeadersInit = {
      Accept: "application/json",
      "X-Requested-With": "XMLHttpRequest",
      ...(authHeader ? { Authorization: authHeader } : {}),
    };

    let existingExams: any[] = [];
    try {
      const res = await fetch(`${baseApi}/api/v1/admin/exams/export?department_id=${targetDeptId}`, {
        headers,
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json().catch(() => null);
        if (data && Array.isArray(data.exams)) {
          existingExams = data.exams;
        }
      }
    } catch {
      // If direct export fails, assume empty existing for mock/test environments
    }

    const existingExamMap = new Map<number, any>();
    existingExams.forEach((e) => existingExamMap.set(Number(e.id), e));

    const existingQuestionMap = new Map<number, any>();
    existingExams.forEach((e) => {
      const qs = e.questions || e.exam_questions || [];
      qs.forEach((qItem: any) => {
        const q = qItem.question || qItem;
        if (q?.id) existingQuestionMap.set(Number(q.id), q);
      });
    });

    let examsDetected = examsList.length;
    let existingExamsMatched = 0;
    let questionsDetected = 0;
    let existingQuestionsMatched = 0;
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

    examsList.forEach((exam) => {
      const examId = Number(exam.id);
      const matchedExam = existingExamMap.get(examId);
      if (matchedExam) {
        existingExamsMatched++;
      } else {
        unknownRecords++;
      }

      const rawQuestions = exam.questions || exam.exam_questions || [];
      const normalized = normalizeQuestions(rawQuestions);
      questionsDetected += normalized.length;

      normalized.forEach((q) => {
        const qId = q.id ? Number(q.id) : null;
        const existingQ = qId !== null ? existingQuestionMap.get(qId) : null;

        if (existingQ) {
          existingQuestionsMatched++;
          let textChanged = false;
          let answerChanged = false;
          let explanationUpdated = false;
          let curriculumChanged = false;

          const oldText = existingQ.question_text || existingQ.text || "";
          if (oldText.trim() !== q.question_text.trim()) {
            textChanged = true;
            questionsWithWordingChanges++;
          }

          const oldExplanation = existingQ.explanation || "";
          if (!oldExplanation && q.explanation) {
            explanationUpdated = true;
            explanationsAdded++;
          } else if (oldExplanation && q.explanation && oldExplanation !== q.explanation) {
            explanationUpdated = true;
            explanationsImproved++;
          }

          const oldCourseId = existingQ.course_id ?? null;
          const newCourseId = q.course_id ?? null;
          if (oldCourseId !== newCourseId) {
            curriculumChanged = true;
            curriculumMappingsUpdated++;
          }

          // Check answer changes
          const oldOpts = existingQ.options || [];
          const newOpts = q.options || [];
          if (oldOpts.length !== newOpts.length) {
            changedOptions++;
          } else {
            for (let i = 0; i < oldOpts.length; i++) {
              const oldCorrect = Boolean(oldOpts[i].is_correct);
              const newCorrect = Boolean(newOpts[i]?.is_correct);
              if (oldCorrect !== newCorrect) {
                answerChanged = true;
                questionsWithUpdatedAnswers++;
                break;
              }
            }
          }

          if (textChanged || answerChanged || explanationUpdated || curriculumChanged) {
            questionComparisons.push({
              question_id: qId,
              exam_id: examId,
              previous_text: oldText,
              updated_text: q.question_text,
              previous_explanation: oldExplanation,
              updated_explanation: q.explanation || "",
              changes_detected: {
                text_changed: textChanged,
                answer_changed: answerChanged,
                explanation_updated: explanationUpdated,
                curriculum_changed: curriculumChanged,
              },
            });
          }
        } else {
          unknownRecords++;
          manualReviewRequired++;
        }
      });
    });

    // Check missing records (existing questions not in upload)
    existingExams.forEach((e) => {
      const eId = Number(e.id);
      const uploadedExam = examsList.find((ex) => Number(ex.id) === eId);
      const uploadedQIds = new Set(
        (uploadedExam?.questions || uploadedExam?.exam_questions || []).map((q: any) => Number(q.id || q.question?.id))
      );
      const existingQs = e.questions || e.exam_questions || [];
      existingQs.forEach((qItem: any) => {
        const qId = Number(qItem.id || qItem.question?.id);
        if (!uploadedQIds.has(qId)) {
          missingRecords++;
        }
      });
    });

    return NextResponse.json({
      ok: true,
      success: true,
      department_id: targetDeptId,
      summary: {
        exams_detected: examsDetected,
        existing_exams_matched: existingExamsMatched,
        questions_detected: questionsDetected,
        existing_questions_matched: existingQuestionsMatched,
        questions_with_wording_changes: questionsWithWordingChanges,
        questions_with_updated_answers: questionsWithUpdatedAnswers,
        explanations_added: explanationsAdded,
        explanations_improved: explanationsImproved,
        curriculum_mappings_updated: curriculumMappingsUpdated,
        changed_options: changedOptions,
        manual_review_required: manualReviewRequired,
        unknown_records: unknownRecords,
        missing_records: missingRecords,
      },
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
 * Safely synchronizes corrected department exam questions into existing Ofijan database without duplicates.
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

    // Re-verify department ID match
    for (const exam of examsList) {
      const examDeptId = exam.department_id ? Number(exam.department_id) : null;
      if (examDeptId !== null && examDeptId !== targetDeptId) {
        return NextResponse.json(
          {
            ok: false,
            error: `Department mismatch: Uploaded file contains exams belonging to department ID ${examDeptId}, but target department is ID ${targetDeptId}.`,
          },
          { status: 422 }
        );
      }
    }

    const baseApi = backendUrl.replace(/\/api\/?$/, "");
    const headers: HeadersInit = {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-Requested-With": "XMLHttpRequest",
      ...(authHeader ? { Authorization: authHeader } : {}),
    };

    let examsUpdated = 0;
    let questionsUpdated = 0;
    let answersCorrected = 0;
    let explanationsAdded = 0;
    let explanationsImproved = 0;
    let curriculumMappingsUpdated = 0;
    let skippedQuestions = 0;
    let failedUpdates = 0;
    let manualReviewRequired = 0;

    for (const examItem of examsList) {
      const examId = Number(examItem.id);
      if (!examId || isNaN(examId)) {
        manualReviewRequired++;
        continue;
      }

      // Update exam record
      try {
        const examPayload: any = {
          exam_title: examItem.exam_title || examItem.title,
          description: examItem.description,
          category_id: examItem.category_id ? Number(examItem.category_id) : undefined,
          department_id: targetDeptId,
          total_time: examItem.total_time ? Number(examItem.total_time) : undefined,
          passing_percentage: examItem.passing_percentage ? Number(examItem.passing_percentage) : undefined,
          academic_year: examItem.academic_year,
        };

        const updateRes = await fetch(`${baseApi}/api/v1/exams/${examId}`, {
          method: "PUT",
          headers,
          body: JSON.stringify(examPayload),
        });

        if (updateRes.ok) {
          examsUpdated++;
        }
      } catch {
        failedUpdates++;
      }

      // Update questions
      const questions = normalizeQuestions(examItem.questions || examItem.exam_questions || []);
      for (const q of questions) {
        if (!q.id) {
          skippedQuestions++;
          continue;
        }

        try {
          const qPayload: any = {
            question_text: q.question_text,
            explanation: q.explanation || "",
            points: q.points || 1,
            department_id: targetDeptId,
            ...questionMetadataPayload(q),
            course_id: q.course_id ?? undefined,
            chapter_id: q.chapter_id ?? undefined,
            topic_id: q.topic_id ?? undefined,
            sub_topic_id: q.sub_topic_id ?? undefined,
            options: q.options.map((o) => ({
              id: o.id,
              option_text: o.option_text,
              is_correct: o.is_correct ? 1 : 0,
            })),
          };

          const qRes = await fetch(`${baseApi}/api/v1/questions/${q.id}`, {
            method: "PUT",
            headers,
            body: JSON.stringify(qPayload),
          });

          if (qRes.ok) {
            questionsUpdated++;
            if (q.explanation) explanationsAdded++;
          } else {
            failedUpdates++;
          }
        } catch {
          failedUpdates++;
        }
      }
    }

    const totalQuestions = examsList.reduce((sum, e) => sum + (e.questions?.length || e.exam_questions?.length || 0), 0);

    return NextResponse.json({
      ok: true,
      success: true,
      message: `Successfully synchronized department ID ${targetDeptId}: updated ${examsUpdated} exam(s) and ${questionsUpdated} question(s).`,
      metrics: {
        department_id: targetDeptId,
        exams_detected: examsList.length,
        exams_updated: examsUpdated,
        questions_detected: totalQuestions,
        questions_updated: questionsUpdated,
        answers_corrected: answersCorrected,
        explanations_added: explanationsAdded,
        explanations_improved: explanationsImproved,
        curriculum_mappings_updated: curriculumMappingsUpdated,
        unchanged_questions: Math.max(0, totalQuestions - questionsUpdated),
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


