import { telegramSettingsStore } from "@/lib/telegram-settings-store";
import { adminTokenStore } from "@/lib/admin-token-store";
import { getBackendBaseUrl } from "@/lib/backend-url";
import { shuffle } from "@/lib/telegram-dispatch-log";

const LARAVEL_API_URL = getBackendBaseUrl();

export interface FetchedTelegramQuestion {
  id: number;
  question_text: string;
  explanation?: string;
  options: Array<{
    id?: number | string;
    option_text: string;
    is_correct: boolean | number;
    option_label?: string | null;
  }>;
  department_id?: number;
  exam_id?: number;
  exam_title?: string;
  text?: string;
  title?: string;
}

/**
 * Helper to perform an authenticated GET request expecting JSON.
 */
async function helperFetch(url: string, headers: Record<string, string>): Promise<any> {
  try {
    const res = await fetch(url, { headers });
    if (!res.ok) return null;
    const ct = res.headers.get("content-type") || "";
    if (!ct.includes("application/json")) return null;
    return await res.json().catch(() => null);
  } catch {
    return null;
  }
}

/**
 * Normalizes question options from various backend shapes.
 */
function normalizeQuestionOptions(rawOptions: any[]): any[] {
  if (!Array.isArray(rawOptions)) return [];
  return rawOptions.map((opt, idx) => {
    const text = typeof opt === "string" ? opt : (opt.option_text || opt.text || "");
    // Backend flags can be true/1/"1"/"true"; the string "0" must NOT count as correct.
    const flag = (v: any) =>
      v === true || v === 1 || v === "1" || (typeof v === "string" && v.toLowerCase() === "true");
    const isCorrect = typeof opt === "object" && opt !== null
      ? flag(opt.is_correct) || flag(opt.isCorrect)
      : false;
    return {
      id: opt?.id,
      option_text: text,
      is_correct: isCorrect ? 1 : 0,
      order_number: opt?.order_number || idx + 1,
    };
  });
}

/**
 * Fetches department-isolated questions for automated Telegram quiz delivery.
 *
 * Guarantees that:
 * 1. Questions returned strictly belong to the specified department.
 * 2. Exams associated with the department are used as the primary, authoritative source.
 * 3. Never falls back to a global or un-scoped category query.
 */
export async function fetchQuestionsForDepartment(
  deptId: string | number,
  arg2?: any,
  arg3?: any,
  arg4?: any
): Promise<FetchedTelegramQuestion[]> {
  const numericDeptId = Number(deptId);
  if (!deptId || deptId === "global" || isNaN(numericDeptId)) {
    console.warn("[Telegram Questions] fetchQuestionsForDepartment: missing or invalid deptId — skipping");
    return [];
  }

  // Parse polymorphic arguments:
  // (deptId, count, authHeader) OR (deptId, examCategoryId, count, authHeader)
  let count = 5;
  let authHeader: string | undefined = undefined;

  if (typeof arg2 === "number") {
    count = arg2;
    if (typeof arg3 === "string") authHeader = arg3;
  } else if (typeof arg3 === "number") {
    count = arg3;
    if (typeof arg4 === "string") authHeader = arg4;
    else if (typeof arg2 === "string" && arg2.startsWith("Bearer ")) authHeader = arg2;
  } else if (typeof arg2 === "string" && arg2.startsWith("Bearer ")) {
    authHeader = arg2;
  }

  const effectiveAuth = authHeader || adminTokenStore.getAuthHeader();
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-Requested-With": "XMLHttpRequest",
  };
  if (effectiveAuth) {
    headers["Authorization"] = effectiveAuth;
  }

  const collected: FetchedTelegramQuestion[] = [];

  // ── Strategy 1: Department-Exam Hierarchy (Authoritative in Production) ─────
  // Fetch department details from /api/v1/departments/{deptId}.
  // In Laravel, the department payload includes `exams` belonging strictly to this department.
  try {
    const deptJson = await helperFetch(`${LARAVEL_API_URL}/api/v1/departments/${numericDeptId}`, headers);
    const deptData = deptJson?.data || deptJson;
    const departmentExams = Array.isArray(deptData?.exams) ? deptData.exams : [];

    if (departmentExams.length > 0) {
      // Shuffle exams to give variety across days
      const shuffledExams: any[] = shuffle<any>(departmentExams);

      for (const exam of shuffledExams) {
        if (!exam?.id) continue;
        const qJson = await helperFetch(`${LARAVEL_API_URL}/api/v1/exams/${exam.id}/questions`, headers);
        if (!qJson) continue;

        const rawList =
          qJson?.data?.exam_questions ||
          qJson?.data?.questions ||
          qJson?.exam_questions ||
          qJson?.questions ||
          (Array.isArray(qJson?.data) ? qJson.data : Array.isArray(qJson) ? qJson : []);

        for (const item of rawList) {
          const q = item.question || item;
          const text = q.question_text || q.text || q.title;
          if (!text) continue;

          let options = q.options || q.question_options || [];
          if (!Array.isArray(options) || options.length === 0) {
            // Lazy load options if omitted
            const optJson = await helperFetch(
              `${LARAVEL_API_URL}/api/v1/question-options/question/${q.id}`,
              headers
            );
            const optList = optJson?.data ?? (Array.isArray(optJson) ? optJson : null);
            if (Array.isArray(optList) && optList.length > 0) {
              options = optList;
            }
          }

          collected.push({
            id: q.id,
            question_text: text,
            explanation: q.explanation || "",
            options: normalizeQuestionOptions(options),
            department_id: numericDeptId,
            exam_id: exam.id,
            exam_title: exam.exam_title,
          });
        }

        // Once we have enough questions for a good shuffle pool, break early
        if (collected.length >= Math.max(count * 4, 30)) {
          break;
        }
      }
    }
  } catch (err: any) {
    console.warn(`[Telegram Questions] Strategy 1 failed for dept ${deptId}:`, err.message);
  }

  // ── Strategy 2: If Strategy 1 yielded nothing, query /api/v1/exams ─────────
  if (collected.length === 0) {
    try {
      const examsJson = await helperFetch(`${LARAVEL_API_URL}/api/v1/exams?per_page=100`, headers);
      const allExams = examsJson?.data || (Array.isArray(examsJson) ? examsJson : []);
      const deptExams = allExams.filter(
        (e: any) => Number(e.department_id ?? e.department?.id) === numericDeptId
      );

      for (const exam of deptExams) {
        if (!exam?.id) continue;
        const qJson = await helperFetch(`${LARAVEL_API_URL}/api/v1/exams/${exam.id}/questions`, headers);
        if (!qJson) continue;

        const rawList =
          qJson?.data?.exam_questions ||
          qJson?.data?.questions ||
          qJson?.exam_questions ||
          qJson?.questions ||
          (Array.isArray(qJson?.data) ? qJson.data : Array.isArray(qJson) ? qJson : []);

        for (const item of rawList) {
          const q = item.question || item;
          const text = q.question_text || q.text || q.title;
          if (!text) continue;

          let options = q.options || q.question_options || [];
          collected.push({
            id: q.id,
            question_text: text,
            explanation: q.explanation || "",
            options: normalizeQuestionOptions(options),
            department_id: numericDeptId,
            exam_id: exam.id,
            exam_title: exam.exam_title,
          });
        }

        if (collected.length >= Math.max(count * 4, 30)) break;
      }
    } catch (err: any) {
      console.warn(`[Telegram Questions] Strategy 2 failed for dept ${deptId}:`, err.message);
    }
  }

  // ── Strategy 3: Direct questions query fallback ────────────────────────────
  // Supports test mocks and direct endpoints where /questions?department_id=X is mocked.
  // Crucially verifies department ownership so questions from other departments are rejected.
  if (collected.length === 0) {
    const directUrls = [
      `${LARAVEL_API_URL}/api/v1/questions?department_id=${numericDeptId}&per_page=50&with_options=1`,
      `${LARAVEL_API_URL}/api/questions?department_id=${numericDeptId}&per_page=50&with_options=1`,
    ];

    for (const url of directUrls) {
      const json = await helperFetch(url, headers);
      if (!json) continue;
      const list = json?.data ?? (Array.isArray(json) ? json : null);
      if (Array.isArray(list) && list.length > 0) {
        for (const q of list) {
          const text = q.question_text || q.text || q.title;
          if (!text) continue;

          // Department isolation check: if question or exam specifies a conflicting dept, discard!
          const qDept = q.department_id != null ? Number(q.department_id) : null;
          const examDept = q.exam?.department_id != null ? Number(q.exam.department_id) : null;

          if (qDept !== null && qDept !== numericDeptId) continue;
          if (examDept !== null && examDept !== numericDeptId) continue;

          collected.push({
            id: q.id,
            question_text: text,
            explanation: q.explanation || "",
            options: normalizeQuestionOptions(q.options || q.question_options || []),
            department_id: numericDeptId,
            exam_id: q.exam?.id,
            exam_title: q.exam?.exam_title,
          });
        }
        if (collected.length > 0) break;
      }
    }
  }

  // If questions were fetched from live backend, update local department cache
  if (collected.length > 0) {
    telegramSettingsStore.cacheQuestions(deptId, collected);
    const shuffled = shuffle(collected);
    return shuffled.slice(0, count);
  }

  // ── Strategy 4: Department-Isolated Cached Questions ───────────────────────
  const cached = telegramSettingsStore.getCachedQuestions(deptId);
  const validCached = cached.filter((q: any) => {
    if (!q) return false;
    const qDept = q.department_id != null ? Number(q.department_id) : null;
    const examDept = q.exam?.department_id != null ? Number(q.exam.department_id) : null;
    if (qDept !== null && qDept !== numericDeptId) return false;
    if (examDept !== null && examDept !== numericDeptId) return false;
    return true;
  });

  if (validCached.length > 0) {
    const shuffled = shuffle(validCached);
    return shuffled.slice(0, count);
  }

  // ── Never Fallback to Global or Un-scoped Pool ────────────────────────────
  console.warn(
    `[Telegram Questions] No questions found strictly belonging to department_id=${deptId}. Skipping to prevent cross-department contamination.`
  );
  return [];
}

/**
 * Fetches a single random question strictly belonging to the specified department.
 */
export async function fetchQuestionForDepartment(
  deptId: string | number,
  arg2?: any,
  arg3?: any
): Promise<FetchedTelegramQuestion | null> {
  let authHeader: string | undefined = undefined;
  if (typeof arg2 === "string" && arg2.startsWith("Bearer ")) {
    authHeader = arg2;
  } else if (typeof arg3 === "string" && arg3.startsWith("Bearer ")) {
    authHeader = arg3;
  }
  const questions = await fetchQuestionsForDepartment(deptId, 1, authHeader);
  return questions.length > 0 ? questions[0] : null;
}
