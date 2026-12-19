// Shared question-metadata stats for the admin departments and exams pages.
//
// The departments list needs, per department, how many exams it contains, how
// many questions those exams hold, and how many of those questions carry
// enrichment (explanation, answer, topic, difficulty, knowledge domain, bloom
// level, …). The exams page clusters exams by department and shows the same
// per-exam question metadata when a department is expanded. All the counting
// lives here so both pages stay consistent.

export interface QuestionMetaProfile {
  hasExplanation: boolean;
  hasAnswer: boolean; // an option flagged correct OR a free-text answer
  hasOptions: boolean;
  hasTopic: boolean;
  hasSubTopic: boolean;
  hasDifficulty: boolean;
  hasKnowledgeDomain: boolean;
  hasBloomLevel: boolean;
  hasImage: boolean;
  hasPassage: boolean;
  /** Any enrichment beyond the question text/options (topic, subtopic,
      difficulty, knowledge domain, bloom level, image, passage, group). */
  hasOtherMetadata: boolean;
}

export interface QuestionStats {
  total: number;
  withExplanation: number;
  withoutExplanation: number;
  withAnswer: number;
  withOptions: number;
  withTopic: number;
  withSubTopic: number;
  withDifficulty: number;
  withKnowledgeDomain: number;
  withBloomLevel: number;
  withImage: number;
  withPassage: number;
  /** Count of questions carrying ANY other metadata (see hasOtherMetadata). */
  withOtherMetadata: number;
}

export interface ExamQuestionSummary {
  exam_id: number;
  exam_title: string;
  questions: QuestionStats;
}

export interface DepartmentQuestionSummary {
  department_id: number;
  exams_count: number;
  total_questions: number;
  questions: QuestionStats;
  exams: ExamQuestionSummary[];
}

const EMPTY_STATS: QuestionStats = {
  total: 0,
  withExplanation: 0,
  withoutExplanation: 0,
  withAnswer: 0,
  withOptions: 0,
  withTopic: 0,
  withSubTopic: 0,
  withDifficulty: 0,
  withKnowledgeDomain: 0,
  withBloomLevel: 0,
  withImage: 0,
  withPassage: 0,
  withOtherMetadata: 0,
};

export function analyzeQuestion(q: any): QuestionMetaProfile {
  const options = Array.isArray(q?.options) ? q.options : null;
  const images = Array.isArray(q?.images) ? q.images : null;
  const hasExplanation = typeof q?.explanation === "string" && q.explanation.trim().length > 0;
  const hasAnswer = !!q?.answer || (options?.some((o: any) => o?.is_correct) ?? false);
  const hasOptions = (options?.length ?? 0) > 0;
  const hasTopic = !!q?.topic_id;
  const hasSubTopic = !!q?.sub_topic_id;
  const hasDifficulty = !!q?.difficulty;
  const hasKnowledgeDomain = !!q?.knowledge_domain;
  const hasBloomLevel = !!q?.bloom_level;
  const hasImage = !!q?.question_image || (images?.length ?? 0) > 0;
  const hasPassage = !!q?.passage_id;
  const hasOtherMetadata =
    hasTopic || hasSubTopic || hasDifficulty || hasKnowledgeDomain || hasBloomLevel || hasImage || hasPassage || !!q?.group_id;

  return {
    hasExplanation,
    hasAnswer,
    hasOptions,
    hasTopic,
    hasSubTopic,
    hasDifficulty,
    hasKnowledgeDomain,
    hasBloomLevel,
    hasImage,
    hasPassage,
    hasOtherMetadata,
  };
}

export function summarizeQuestions(questions: any[]): QuestionStats {
  const s: QuestionStats = {
    total: questions.length,
    withExplanation: 0,
    withoutExplanation: 0,
    withAnswer: 0,
    withOptions: 0,
    withTopic: 0,
    withSubTopic: 0,
    withDifficulty: 0,
    withKnowledgeDomain: 0,
    withBloomLevel: 0,
    withImage: 0,
    withPassage: 0,
    withOtherMetadata: 0,
  };
  for (const q of questions) {
    const p = analyzeQuestion(q);
    if (p.hasExplanation) s.withExplanation++;
    else s.withoutExplanation++;
    if (p.hasAnswer) s.withAnswer++;
    if (p.hasOptions) s.withOptions++;
    if (p.hasTopic) s.withTopic++;
    if (p.hasSubTopic) s.withSubTopic++;
    if (p.hasDifficulty) s.withDifficulty++;
    if (p.hasKnowledgeDomain) s.withKnowledgeDomain++;
    if (p.hasBloomLevel) s.withBloomLevel++;
    if (p.hasImage) s.withImage++;
    if (p.hasPassage) s.withPassage++;
    if (p.hasOtherMetadata) s.withOtherMetadata++;
  }
  return s;
}

// Resolve which department an exam belongs to, tolerating the different
// relationship shapes returned by the API. In particular, some endpoints
// serialize the exam -> department pivot/relationship instead of exposing a
// top-level department_id. Do not coerce missing/empty values to 0.
export function resolveExamDepartmentId(exam: any): number | null {
  const relation = Array.isArray(exam?.department)
    ? exam.department[0]
    : exam?.department;

  const candidates = [
    exam?.department_id,
    exam?.dept_id,
    exam?.departmentId,
    relation?.id,
    relation?.department_id,
    relation?.pivot?.department_id,
    exam?.department_pivot?.department_id,
    exam?.pivot?.department_id,
    exam?.exam_department?.department_id,
    exam?.departments?.[0]?.id,
    exam?.departments?.[0]?.department_id,
    exam?.department_ids?.[0],
  ];

  for (const candidate of candidates) {
    if (candidate === null || candidate === undefined || candidate === "") continue;
    const id = Number(candidate);
    if (Number.isSafeInteger(id) && id > 0) return id;
  }

  return null;
}

// Group the global questions list by every linked exam so shared questions
// are counted in each exam that contains them. The backend's canonical
// relationship is Question::exams() through the exam_questions pivot. The
// singular exam relation and exam_id remain fallbacks for older API payloads.
export function buildQuestionStatsByExam(allQuestions: any[]): Record<number, QuestionStats> {
  const byExam: Record<number, any[]> = {};

  for (const q of allQuestions ?? []) {
    const relatedExams: any[] = Array.isArray(q?.exams) ? q.exams : [];
    const relatedIds: number[] = [];
    for (const exam of relatedExams) {
      const id = Number(exam?.id ?? exam?.exam_id);
      if (Number.isSafeInteger(id) && id >= 0) relatedIds.push(id);
    }

    if (relatedIds.length === 0) {
      const rel = Array.isArray(q?.exam) ? q.exam[0] : q?.exam;
      const fallbackId = q?.exam_id ?? rel?.id ?? rel?.exam_id;
      const id = Number(fallbackId);
      if (Number.isSafeInteger(id) && id >= 0) relatedIds.push(id);
    }

    // Avoid counting the same question twice for an exam if an API payload
    // happens to contain duplicate relationship entries.
    for (const examId of new Set(relatedIds)) {
      if (!byExam[examId]) byExam[examId] = [];
      byExam[examId].push(q);
    }
  }

  const out: Record<number, QuestionStats> = {};
  for (const [examId, qs] of Object.entries(byExam)) {
    out[Number(examId)] = summarizeQuestions(qs);
  }
  return out;
}

// Compute per-department summaries (exams + aggregate question metadata).
// `exams` is the full exam list, `questionsByExam` comes from
// buildQuestionStatsByExam, and `departments` is the full department list.
export function buildDepartmentQuestionSummaries(
  departments: any[],
  exams: any[],
  questionsByExam: Record<number, QuestionStats>
): Record<number, DepartmentQuestionSummary> {
  const summary: Record<number, DepartmentQuestionSummary> = {};
  const deptIds = new Set<number>();
  departments.forEach((d: any) => {
    if (d?.id != null) deptIds.add(Number(d.id));
  });

  for (const exam of exams ?? []) {
    const deptId = resolveExamDepartmentId(exam);
    if (deptId == null || Number.isNaN(deptId)) {
      console.warn(`[Stats] Exam ${exam.id} has no valid department_id`);
      continue;
    }
    if (!deptIds.has(deptId)) {
      console.warn(`[Stats] Exam ${exam.id} points to non-existent department ${deptId}`);
      continue;
    }

    const stats = questionsByExam[exam.id] ?? summarizeQuestions([]);
    if (!summary[deptId]) {
      summary[deptId] = {
        department_id: deptId,
        exams_count: 0,
        total_questions: 0,
        questions: EMPTY_STATS,
        exams: [],
      };
    }
    summary[deptId].exams.push({
      exam_id: exam.id,
      exam_title: exam.exam_title,
      questions: stats,
    });
    summary[deptId].exams_count++;
    summary[deptId].total_questions += stats.total;
    summary[deptId].questions = addStats(summary[deptId].questions, stats);
  }

  // Departments without exams still get a summary (all zeros) so the UI can
  // render "0 exams" instead of hiding them.
  deptIds.forEach((deptId) => {
    if (!summary[deptId]) {
      summary[deptId] = {
        department_id: deptId,
        exams_count: 0,
        total_questions: 0,
        questions: { ...EMPTY_STATS },
        exams: [],
      };
    }
  });

  return summary;
}

function addStats(a: QuestionStats, b: QuestionStats): QuestionStats {
  return {
    total: a.total + b.total,
    withExplanation: a.withExplanation + b.withExplanation,
    withoutExplanation: a.withoutExplanation + b.withoutExplanation,
    withAnswer: a.withAnswer + b.withAnswer,
    withOptions: a.withOptions + b.withOptions,
    withTopic: a.withTopic + b.withTopic,
    withSubTopic: a.withSubTopic + b.withSubTopic,
    withDifficulty: a.withDifficulty + b.withDifficulty,
    withKnowledgeDomain: a.withKnowledgeDomain + b.withKnowledgeDomain,
    withBloomLevel: a.withBloomLevel + b.withBloomLevel,
    withImage: a.withImage + b.withImage,
    withPassage: a.withPassage + b.withPassage,
    withOtherMetadata: a.withOtherMetadata + b.withOtherMetadata,
  };
}

// Human-readable label rows for the detail panels. Every row is rendered even
// when its count is 0 so the admin sees a full picture at a glance.
export function buildMetadataBreakdown(stats: QuestionStats): { label: string; count: number }[] {
  return [
    { label: "Questions", count: stats.total },
    { label: "With Explanation", count: stats.withExplanation },
    { label: "Without Explanation", count: stats.withoutExplanation },
    { label: "With Correct Answer", count: stats.withAnswer },
    { label: "With Options", count: stats.withOptions },
    { label: "With Topic", count: stats.withTopic },
    { label: "With Sub-Topic", count: stats.withSubTopic },
    { label: "With Difficulty", count: stats.withDifficulty },
    { label: "With Knowledge Domain", count: stats.withKnowledgeDomain },
    { label: "With Bloom Level", count: stats.withBloomLevel },
    { label: "With Image", count: stats.withImage },
    { label: "With Passage", count: stats.withPassage },
    { label: "With Other Metadata", count: stats.withOtherMetadata },
  ];
}