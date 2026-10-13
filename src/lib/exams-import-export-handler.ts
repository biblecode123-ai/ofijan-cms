import { NextRequest, NextResponse } from "next/server";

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
  question_type?: string;
  topic_id?: number | null;
  topic_name?: string;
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
  total_time?: number;
  passing_percentage?: number;
  audience?: string;
  is_active?: boolean;
  is_premium?: boolean;
  academic_year?: string | null;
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
        question_type: q.question_type || (rawOpts.length > 0 ? "multiple_choice" : "open"),
        topic_id: q.topic_id || null,
        topic_name: q.topic?.name || q.topic_name,
        options: normalizeOptions(rawOpts),
      };
    })
    .filter((q): q is CleanQuestion => q !== null);
}

/**
 * Parses uploaded JSON from either multipart FormData (json_file / file) or raw JSON text.
 */
async function parseUploadedJson(request: NextRequest): Promise<any> {
  const contentType = request.headers.get("content-type") || "";

  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData();
    const file = formData.get("json_file") || formData.get("file");
    if (!file) {
      const keys = Array.from(formData.keys());
      throw new Error("No file uploaded (keys found: " + keys.join(", ") + "). Please select a JSON file to upload. Content-Type: " + contentType);
    }

    if (typeof (file as any).text === "function") {
      const fileText = await (file as any).text();
      return JSON.parse(fileText);
    } else if (typeof file === "string") {
      return JSON.parse(file);
    } else {
      throw new Error("Unable to read uploaded file format.");
    }
  }

  const rawBody = await request.text();
  if (!rawBody.trim()) {
    throw new Error("Request body is empty. Please provide JSON payload. Content-Type: " + contentType);
  }
  return JSON.parse(rawBody);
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
  authHeader: string | null
): Promise<NextResponse> {
  try {
    const searchParams = request.nextUrl.searchParams;
    // Extract exam_ids parameter: can be exam_ids[] or exam_ids
    const examIds = searchParams.getAll("exam_ids[]").concat(searchParams.getAll("exam_ids"));
    const departmentId = searchParams.get("department_id");

    const baseApi = backendUrl.replace(/\/api\/?$/, "");
    const headers: HeadersInit = {
      Accept: "application/json",
      "X-Requested-With": "XMLHttpRequest",
      ...(authHeader ? { Authorization: authHeader } : {}),
    };

    let targetIds: number[] = examIds
      .map((id) => parseInt(id, 10))
      .filter((id) => !isNaN(id) && id > 0);

    // If no explicit exam_ids provided, fetch exams matching department or all exams
    if (targetIds.length === 0) {
      const qs = departmentId ? `?department_id=${departmentId}&per_page=100` : "?per_page=100";
      const listRes = await fetch(`${baseApi}/api/v1/exams${qs}`, { headers });
      if (listRes.ok) {
        const listJson = await listRes.json().catch(() => null);
        const exams = Array.isArray(listJson)
          ? listJson
          : Array.isArray(listJson?.data)
          ? listJson.data
          : [];
        targetIds = exams.map((e: any) => e.id).filter(Boolean);
      }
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
    const exportedExams: CleanExam[] = [];

    await Promise.all(
      targetIds.map(async (examId) => {
        try {
          // 1. Fetch exam metadata
          const examRes = await fetch(`${baseApi}/api/v1/exams/${examId}`, { headers });
          if (!examRes.ok) return;

          const examJson = await examRes.json().catch(() => null);
          const rawExam = examJson?.data || examJson;
          if (!rawExam || !rawExam.id) return;

          // 2. Fetch questions for exam
          let questions: CleanQuestion[] = [];
          const qRes = await fetch(`${baseApi}/api/v1/exams/${examId}/questions`, { headers });
          if (qRes.ok) {
            const qJson = await qRes.json().catch(() => null);
            const rawList =
              qJson?.data?.exam_questions ||
              qJson?.data?.questions ||
              qJson?.exam_questions ||
              qJson?.questions ||
              (Array.isArray(qJson?.data) ? qJson.data : Array.isArray(qJson) ? qJson : []);
            questions = normalizeQuestions(rawList);
          }

          // Fallback if exam metadata already included questions
          if (questions.length === 0 && (rawExam.exam_questions || rawExam.questions)) {
            questions = normalizeQuestions(rawExam.exam_questions || rawExam.questions);
          }

          exportedExams.push({
            id: rawExam.id,
            exam_title: rawExam.exam_title || `Exam #${rawExam.id}`,
            description: rawExam.description || "",
            category_id: rawExam.category_id,
            category_name: rawExam.category?.name || rawExam.category?.category_name,
            department_id: rawExam.department_id,
            department_name: rawExam.department?.name,
            total_time: rawExam.total_time,
            passing_percentage: rawExam.passing_percentage,
            audience: rawExam.audience || (rawExam.is_premium ? "premium" : "public"),
            is_active: Boolean(rawExam.is_active),
            is_premium: Boolean(rawExam.is_premium),
            academic_year: rawExam.academic_year || null,
            created_at: rawExam.created_at,
            questions,
          });
        } catch (err: any) {
          console.warn(`[API Export] Failed to fetch exam ${examId}:`, err.message);
        }
      })
    );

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
  authHeader: string | null
): Promise<NextResponse> {
  try {
    const parsedJson = await parseUploadedJson(request);
    const examsToCreate = extractExamsList(parsedJson);

    if (examsToCreate.length === 0) {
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

    const createdResults: any[] = [];
    let totalQuestionsCreated = 0;

    for (const examItem of examsToCreate) {
      const examTitle = examItem.exam_title || examItem.title || "Imported Exam";
      const examPayload = {
        exam_title: examTitle,
        description: examItem.description || "",
        category_id: Number(examItem.category_id) || 1,
        department_id: examItem.department_id ? Number(examItem.department_id) : null,
        total_time: Number(examItem.total_time) || 60,
        passing_percentage: Number(examItem.passing_percentage) || 50,
        audience: examItem.audience || (examItem.is_premium ? "premium" : "public"),
        is_active: examItem.is_active !== undefined ? Boolean(examItem.is_active) : true,
        academic_year: examItem.academic_year || null,
      };

      // 1. Create the exam via Laravel backend
      const examRes = await fetch(`${baseApi}/api/v1/exams`, {
        method: "POST",
        headers,
        body: JSON.stringify(examPayload),
      });

      if (!examRes.ok) {
        const errData = await examRes.json().catch(() => ({}));
        throw new Error(
          errData.message || `Failed to create exam "${examTitle}" (status ${examRes.status})`
        );
      }

      const examData = await examRes.json();
      const createdExam = examData?.data || examData;
      const newExamId = createdExam?.id;

      if (!newExamId) {
        throw new Error(`Backend did not return an ID for newly created exam "${examTitle}".`);
      }

      // 2. Create and attach questions if present
      const rawQuestions = examItem.questions || examItem.exam_questions || [];
      const questions = normalizeQuestions(rawQuestions);
      const createdQIds: number[] = [];

      for (const q of questions) {
        try {
          const qPayload: any = {
            question_text: q.question_text,
            explanation: q.explanation || "",
            points: q.points || 1,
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
        total_exams_created: createdResults.length,
        total_questions_created: totalQuestionsCreated,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("[API Create New] Error:", error.message);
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
  authHeader: string | null
): Promise<NextResponse> {
  try {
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
      ...(authHeader ? { Authorization: authHeader } : {}),
    };

    let updatedExamsCount = 0;
    let updatedQuestionsCount = 0;

    for (const examItem of examsToUpdate) {
      const examId = examItem.id;
      if (examId) {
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
        }

        // Update questions if present
        const questions = normalizeQuestions(examItem.questions || examItem.exam_questions || []);
        for (const q of questions) {
          if (q.id) {
            try {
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
