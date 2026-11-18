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
  points?: number;
  difficulty?: string;
  bloom_level?: string;
  question_type?: string;
  topic_id?: number | null;
  topic_name?: string;
  course_id?: number | null;
  chapter_id?: number | null;
  subtopic_id?: number | null;
  order_number?: number;
  image_url?: string | null;
  options: CleanOption[];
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
    .map((item) => {
      // Unpack nested question object if wrapped (e.g. { question: {...}, order_number: 1 })
      const q = item.question || item;
      const text = q.question_text || q.text || q.title || "";
      if (!text) return null;

      const rawOpts = q.options || q.question_options || [];
      return {
        id: q.id,
        question_text: text,
        explanation: q.explanation || "",
        points: Number(item.points || q.points) || 1,
        difficulty: q.difficulty || "medium",
        bloom_level: q.bloom_level || q.bloom_taxonomy,
        question_type: q.question_type || (rawOpts.length > 0 ? "multiple_choice" : "open"),
        topic_id: q.topic_id || null,
        topic_name: q.topic?.name || q.topic_name,
        course_id: q.course_id || null,
        chapter_id: q.chapter_id || null,
        subtopic_id: q.subtopic_id || null,
        order_number: q.order_number || item.order_number || 1,
        image_url: q.image_url || q.media_url || null,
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
    const searchParams = request.nextUrl.searchParams;
    // Extract exam_ids parameter: can be exam_ids[] or exam_ids
    const examIds = searchParams.getAll("exam_ids[]").concat(searchParams.getAll("exam_ids"));
    const departmentId = searchParams.get("department_id");

    const baseApi = backendUrl.replace(/\/api\/?$/, "");
    const headers: HeadersInit = {
      Accept: "application/json",
      "X-Requested-With": "XMLHttpRequest",
      Authorization: authHeader,
    };

    let targetIds: number[] = examIds
      .map((id) => parseInt(id, 10))
      .filter((id) => !isNaN(id) && id > 0);

    // If no explicit exam_ids provided, fetch exams matching department or all exams
    if (targetIds.length === 0) {
      let page = 1;
      let lastPage = 1;
      const collectedIds = new Set<number>();

      do {
        const qs = departmentId 
          ? `?department_id=${departmentId}&per_page=100&page=${page}` 
          : `?per_page=100&page=${page}`;
        
        const listRes = await fetch(`${baseApi}/api/v1/exams${qs}`, { headers });
        if (!listRes.ok) break;
        
        const listJson = await listRes.json().catch(() => null);
        if (!listJson) break;

        const data = listJson?.data || (Array.isArray(listJson) ? listJson : []);
        if (Array.isArray(data)) {
          data.forEach((e: any) => {
            if (e.id) collectedIds.add(e.id);
          });
        }
        
        lastPage = listJson?.meta?.last_page || listJson?.last_page || 1;
        page++;
      } while (page <= lastPage);
      
      targetIds = Array.from(collectedIds);
    }

    if (targetIds.length === 0) {
      return NextResponse.json({
        version: "1.0",
        exported_at: new Date().toISOString(),
        total_exams: 0,
        total_questions: 0,
        exams: [],
        data: [],
      });
    }

    // Fetch details & questions for each exam concurrently
    let exportedExams: CleanExam[] = [];

    // Optimized export is bypassed to guarantee sequential, paginated, and verified export.
    /*
    try {
      const qs = departmentId 
        ? `?department_id=${departmentId}`
        : (targetIds.length > 0 ? `?${targetIds.map(id => `exam_ids[]=${id}`).join('&')}` : '');
      
      if (qs) {
        const exportRes = await fetch(`${baseApi}/api/v1/exams/export${qs}`, { headers });
        if (exportRes.ok) {
          const exportJson = await exportRes.json();
          // Transform ExportController response to CleanExam[]
          exportedExams = (Array.isArray(exportJson) ? exportJson : []).map((item: any) => {
            const e = item.exam || {};
            return {
              id: e.id,
              exam_title: e.title || `Exam #${e.id}`,
              description: e.description || "",
              category_id: e.category_id,
              department_id: e.department_id,
              course_id: e.course_id,
              academic_year: e.academic_year || null,
              total_time: e.total_time,
              is_active: Boolean(e.is_active),
              is_premium: Boolean(e.is_premium),
              questions: normalizeQuestions(item.questions || []),
            };
          });
        }
      }
    } catch (err: any) {
      console.warn(`[API Export] Optimized export failed, falling back to sequential:`, err.message);
    }
    */
    
    // Always use the robust sequential approach to ensure all questions are retrieved.
    if (exportedExams.length === 0) {
      await Promise.all(
        targetIds.map(async (examId) => {
          try {
            // 1. Fetch exam metadata
            const examRes = await fetch(`${baseApi}/api/v1/exams/${examId}`, { headers });
            if (!examRes.ok) return;

            const examJson = await examRes.json().catch(() => null);
            const rawExam = examJson?.data || examJson;
            if (!rawExam || !rawExam.id) return;

            // Enforce strict department isolation
            if (departmentId && rawExam.department_id !== parseInt(departmentId, 10)) {
              console.warn(`[API Export] Exam ${examId} (dept ${rawExam.department_id}) does not match requested dept ${departmentId}. Skipping.`);
              return;
            }

            // 2. Fetch questions for exam (paginated)
            let allQuestions: any[] = [];
            let currentPage = 1;
            let lastPage = 1;
            let totalExpected = 0;

            do {
              const url = `${baseApi}/api/v1/exams/${examId}/questions?page=${currentPage}&per_page=100`;
              console.log(`[API Export] Fetching questions: ${url}`);
              const qRes = await fetch(url, { headers });
              if (!qRes.ok) {
                const qResText = await qRes.text().catch(() => "no body");
                console.error(`[API Export] Failed to fetch questions for exam ${examId} (page ${currentPage}): ${qRes.status} ${qRes.statusText}. Body: ${qResText}`);
                throw new Error(`Failed to fetch questions for exam ${examId} (page ${currentPage}): ${qRes.status} ${qRes.statusText}`);
              }
              const qJson = await qRes.json().catch(() => null);
              if (!qJson) {
                throw new Error(`Invalid JSON response for questions for exam ${examId} (page ${currentPage})`);
              }

              const data = qJson?.data || qJson;
              // Handle both nested and flat responses
              const rawList = data?.exam_questions || data?.questions || (Array.isArray(data) ? data : []);
              allQuestions.push(...rawList);
              
              // Update pagination info
              totalExpected = qJson?.meta?.pagination?.total || qJson?.total || allQuestions.length;
              lastPage = qJson?.meta?.pagination?.total_pages || qJson?.last_page || 1;
              currentPage++;
            } while (currentPage <= lastPage);

            let questions = normalizeQuestions(allQuestions);

            // Log verification
            const exportedCount = questions.length;
            console.log(`Exam ID: ${examId}`);
            console.log(`Expected question count: ${totalExpected}`);
            console.log(`Exported question count: ${exportedCount}`);
            
            if (totalExpected > 0 && exportedCount !== totalExpected) {
                console.error(`[API Export] FAILED: Expected ${totalExpected} questions, but exported ${exportedCount}.`);
                // Failing loudly as requested
                throw new Error(`Incomplete export for exam ${examId}: Expected ${totalExpected}, got ${exportedCount}`);
            }

              exportedExams.push({
                id: rawExam.id,
                exam_title: rawExam.exam_title || `Exam #${rawExam.id}`,
                description: rawExam.description || "",
                category_id: rawExam.category_id,
                category_name: rawExam.category?.name || rawExam.category?.category_name,
                department_id: rawExam.department_id,
                department_name: rawExam.department?.name,
                course_id: rawExam.course_id || null,
                curriculum_id: rawExam.curriculum_id || null,
                exam_type: rawExam.exam_type || rawExam.category?.name || "Standard",
                total_time: rawExam.total_time,
                passing_percentage: rawExam.passing_percentage,
                audience: rawExam.audience || (rawExam.is_premium ? "premium" : "public"),
                is_active: Boolean(rawExam.is_active),
                is_premium: Boolean(rawExam.is_premium),
                academic_year: rawExam.academic_year || null,
                instructions: rawExam.instructions || [],
                created_at: rawExam.created_at,
                questions,
              });
          } catch (err: any) {
            console.error(`[API Export] Failed to fetch exam ${examId}:`, err.message);
            throw err; // Re-throw to fail the Promise.all
          }
        })
      );
    }

    // Sort by id for determinism
    exportedExams.sort((a, b) => a.id - b.id);

    const totalQuestions = exportedExams.reduce((sum, e) => sum + e.questions.length, 0);

    return NextResponse.json({
      version: "1.0",
      exported_at: new Date().toISOString(),
      total_exams: exportedExams.length,
      total_questions: totalQuestions,
      exams: exportedExams,
      data: exportedExams,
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

    for (const examItem of examsToCreate) {
      const examTitle = (config.exam_title || examItem.exam_title || examItem.title || "").trim();
      if (!examTitle) {
        return NextResponse.json(
          { ok: false, error: "Exam title is required and cannot be empty." },
          { status: 422 }
        );
      }

      const categoryId = Number(config.category_id || examItem.category_id);
      if (!categoryId || isNaN(categoryId) || categoryId <= 0) {
        return NextResponse.json(
          { ok: false, error: "Exam category is required. Please select a valid category." },
          { status: 422 }
        );
      }

      const rawDuration = config.total_time ?? config.duration_minutes ?? examItem.total_time ?? examItem.duration_minutes;
      const totalTime = Number(rawDuration);
      if (!totalTime || isNaN(totalTime) || totalTime < 1) {
        return NextResponse.json(
          { ok: false, error: "Allocated examination time is required and must be at least 1 minute." },
          { status: 422 }
        );
      }

      const departmentId = config.department_id !== undefined
        ? (config.department_id ? Number(config.department_id) : null)
        : (examItem.department_id ? Number(examItem.department_id) : null);

      const passingPercentage = config.passing_percentage !== undefined
        ? Math.max(0, Math.min(100, Number(config.passing_percentage) || 50))
        : (examItem.passing_percentage !== undefined ? Number(examItem.passing_percentage) : 50);

      const isActive = config.is_active !== undefined
        ? Boolean(config.is_active)
        : (examItem.is_active !== undefined ? Boolean(examItem.is_active) : false);

      const isPremium = config.is_premium !== undefined
        ? Boolean(config.is_premium)
        : Boolean(examItem.is_premium || examItem.audience === "premium");

      const audience = config.audience || (isPremium ? "premium" : "public");

      const academicYear = (config.academic_year || examItem.academic_year || "").trim() || null;
      const description = (config.description !== undefined ? config.description : examItem.description) || "";
      const password = config.password || examItem.password || null;

      const examPayload: any = {
        exam_title: examTitle,
        description,
        category_id: categoryId,
        department_id: departmentId,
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

      if (Array.isArray(config.instructions) && config.instructions.length > 0) {
        examPayload.instructions = config.instructions;
      } else if (Array.isArray(examItem.instructions) && examItem.instructions.length > 0) {
        examPayload.instructions = examItem.instructions;
      }

      // 1. Try backend atomic create-json endpoint first (DB::transaction with rollback) with a short 3s timeout
      try {
        const atomicController = new AbortController();
        const atomicTimer = setTimeout(() => atomicController.abort(), 3000);

        const atomicRes = await fetch(`${baseApi}/api/v1/admin/exams/create-json`, {
          method: "POST",
          headers,
          signal: atomicController.signal,
          body: JSON.stringify({
            exam: examItem,
            questions: examItem.questions || examItem.exam_questions || [],
            config: {
              ...config,
              exam_title: examTitle,
              category_id: categoryId,
              department_id: departmentId,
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
      const rawQuestions = examItem.questions || examItem.exam_questions || [];
      const questions = normalizeQuestions(rawQuestions);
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
                difficulty: q.difficulty || "medium",
                question_type: q.question_type || "multiple_choice",
                options: q.options.map((o) => ({
                  option_text: o.option_text,
                  is_correct: o.is_correct ? 1 : 0,
                })),
              };
              if (q.topic_id) qPayload.topic_id = q.topic_id;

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
                difficulty: q.difficulty,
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

    const rawQuestions = primaryExam.questions || primaryExam.exam_questions || (Array.isArray(parsedJson?.questions) ? parsedJson.questions : []);

    let missingExplanationCount = 0;
    let missingCorrectAnswerCount = 0;
    let emptyOptionsCount = 0;
    let totalMarks = 0;
    const auditIssues: string[] = [];

    const normalizedQuestions = normalizeQuestions(rawQuestions);

    if (normalizedQuestions.length === 0) {
      errors.push("No questions found in uploaded JSON. Ensure questions are defined in a 'questions' array.");
    } else {
      normalizedQuestions.forEach((q, idx) => {
        const qNum = idx + 1;
        const qPoints = q.points || 1;
        totalMarks += qPoints;

        if (!q.question_text || !q.question_text.trim()) {
          errors.push(`Question #${qNum}: Missing question text`);
        }

        if (!q.explanation || !q.explanation.trim()) {
          missingExplanationCount++;
          if (auditIssues.length < 10) {
            auditIssues.push(`Question #${qNum}: Missing explanation`);
          }
        }

        const opts = q.options || [];
        if (opts.length < 2) {
          emptyOptionsCount++;
          if (auditIssues.length < 10) {
            auditIssues.push(`Question #${qNum}: Has only ${opts.length} option(s) (minimum 2 recommended)`);
          }
        }

        const correctOpts = opts.filter((o) => o.is_correct);
        if (correctOpts.length === 0) {
          missingCorrectAnswerCount++;
          if (auditIssues.length < 10) {
            auditIssues.push(`Question #${qNum}: No option is marked as correct`);
          }
        }
      });
    }

    const questionsPreview = normalizedQuestions.slice(0, 5).map((q, idx) => ({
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
        total_questions: normalizedQuestions.length,
        total_marks: totalMarks,
        missing_explanation_count: missingExplanationCount,
        missing_correct_answer_count: missingCorrectAnswerCount,
        empty_options_count: emptyOptionsCount,
        issues: auditIssues,
      },
      questions_preview: questionsPreview,
      total_exams: examsToValidate.length,
      total_questions: normalizedQuestions.length,
      total_marks: totalMarks,
      exams: examsToValidate.map((e, idx) => ({
        index: idx + 1,
        title: e.exam_title || e.title || `Exam #${idx + 1}`,
        questions_count: Array.isArray(e.questions || e.exam_questions)
          ? (e.questions || e.exam_questions).length
          : 0,
        department_id: e.department_id || null,
        total_time: e.total_time || 60,
      })),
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

