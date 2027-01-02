import { describe, expect, it } from "vitest";
import {
  buildExamInstructionLines,
  buildExamInstructionsHtml,
  dedupeInstructionContent,
  dedupeInstructionHtml,
  dedupeInstructions,
  deriveExamInstructionMeta,
  normalizeInstructionList,
} from "@/lib/instruction-text";

describe("instruction-text", () => {
  it("keeps one copy when an instruction sentence is repeated many times", () => {
    const line = "Total time allowed: 90 minutes.";
    const messy = Array.from({ length: 10 }, () => line).join(" ");
    expect(dedupeInstructionContent(messy)).toBe(line);
  });

  it("removes repeated blocks from HTML instructions but keeps their order", () => {
    const block = "<p>Read every question carefully.</p>";
    const html = `${block}\n${block}\n<p>Total time allowed: 90 minutes.</p>`;
    expect(dedupeInstructionHtml(html)).toBe(
      "<p>Read every question carefully.</p>\n<p>Total time allowed: 90 minutes.</p>",
    );
  });

  it("cleans one HTML paragraph with repeated sentences", () => {
    const html = "<p>Total marks: 26 (1 mark per question). Total marks: 26 (1 mark per question).</p>";
    expect(dedupeInstructionHtml(html)).toBe("<p>Total marks: 26 (1 mark per question).</p>");
  });

  it("marks duplicate instruction rows for removal and returns the cleaned rows", () => {
    const rows = [
      { id: 1, content: "Total time allowed: 90 minutes." },
      { id: 2, content: "Total time allowed: 90 minutes." },
      { id: 3, content: "Total time allowed: 90 minutes. Total time allowed: 90 minutes." },
    ];
    const result = dedupeInstructions(rows);
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toEqual({ id: 1, content: "Total time allowed: 90 minutes." });
    expect(result.duplicates.map((row) => row.id)).toEqual([2, 3]);
  });

  it("normalizes an imported list and removes duplicate entries", () => {
    expect(
      normalizeInstructionList([
        "Read carefully. Read carefully.",
        "Select the best answer.",
        "Read carefully.",
      ]),
    ).toEqual(["Read carefully.", "Select the best answer."]);
  });

  it("builds correct instructions from exam metadata", () => {
    const lines = buildExamInstructionLines({
      questionCount: 26,
      subject: "quantitative methods and statistics",
      totalTimeMinutes: 90,
      optionCount: 4,
      totalMarks: 26,
      marksPerQuestion: 1,
    });

    expect(lines).toEqual([
      "This exam contains 26 multiple-choice questions on quantitative methods and statistics.",
      "Total time allowed: 90 minutes.",
      "Each question has 4 options (A, B, C, D). Select the best answer.",
      "Total marks: 26 (1 mark per question).",
    ]);
    expect(buildExamInstructionsHtml({ questionCount: 1, totalTimeMinutes: 1 })).toContain(
      "<p>This exam contains 1 multiple-choice question.</p>",
    );
  });

  it("derives missing instruction details from the exam questions", () => {
    const questions = Array.from({ length: 26 }, () => ({
      question_type: "multiple_choice",
      points: 1,
      options: [{}, {}, {}, {}],
    }));

    const meta = deriveExamInstructionMeta(
      { subject: "quantitative methods and statistics", totalTimeMinutes: 90 },
      questions,
    );

    expect(meta).toEqual({
      questionCount: 26,
      questionType: "multiple_choice",
      totalMarks: 26,
      marksPerQuestion: 1,
      optionCount: 4,
      subject: "quantitative methods and statistics",
      totalTimeMinutes: 90,
    });
    expect(buildExamInstructionLines(meta)).toEqual([
      "This exam contains 26 multiple-choice questions on quantitative methods and statistics.",
      "Total time allowed: 90 minutes.",
      "Each question has 4 options (A, B, C, D). Select the best answer.",
      "Total marks: 26 (1 mark per question).",
    ]);
  });
});
