
import { describe, it, expect } from 'vitest';
import { buildQuestionStatsByExam } from './exam-department-stats';

describe('buildQuestionStatsByExam', () => {
  it('should correctly group questions by exam_id, including 0', () => {
    const questions = [
      { id: 1, exam_id: 0 },
      { id: 2, exam_id: 1 },
      { id: 3, exam_id: null },
      { id: 4, exam: { id: 0 } },
      { id: 5, exam: { id: 2 } },
    ];

    const stats = buildQuestionStatsByExam(questions);
    
    // Exam 0 should have 2 questions (id 1 and id 4)
    expect(stats[0].total).toBe(2);
    // Exam 1 should have 1 question (id 2)
    expect(stats[1].total).toBe(1);
    // Exam 2 should have 1 question (id 5)
    expect(stats[2].total).toBe(1);
  });
});
