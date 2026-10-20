"use client";

import { ExamEditor } from "@/components/admin/exam-editor";

/**
 * Teacher exam creation reuses the Admin exam editor (the same component the
 * /admin/exams/create page renders) with the teacher role: identical design
 * and behaviour, restricted to the Real Exam category, a single department
 * and the teacher's own questions.
 */
export default function TeacherCreateExamPage() {
  return <ExamEditor role="teacher" />;
}
