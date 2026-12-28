import { dedupeInstructionContent } from "@/lib/instruction-text";

/**
 * Shared exam-structure model used by the teacher exam builder, the preview
 * and the tests. The heading and numbering rules mirror the backend
 * (App\Services\Exam\ExamStructureService) so the preview always matches
 * what the students will see.
 */

export type HeadingStyle = "part" | "section" | "custom";
export type NumberingStyle = "roman" | "arabic" | "none";
export type SharedMaterialType =
  | "none"
  | "scenario"
  | "passage"
  | "table"
  | "diagram"
  | "other";

export interface MediaReference {
  url: string;
  path?: string;
  name?: string;
  mime?: string;
  size?: number;
}

export interface StructureQuestion {
  id: number;
  question_text: string;
  question_type?: string;
  points?: number;
  topic?: { id: number; topic_name: string } | null;
}

export interface StructureSection {
  /** Stable client side key (the backend id is optional). */
  key: string;
  id?: number;
  heading_style: HeadingStyle;
  numbering_style: NumberingStyle;
  title: string;
  instructions: string;
  shared_material_type: SharedMaterialType;
  shared_material_content: string;
  media_references: MediaReference[];
  question_ids: number[];
}

export interface ExamStructure {
  /** General instructions for the whole exam (HTML). */
  instructions: string;
  sections: StructureSection[];
  /** Questions of the exam that belong to no part or section. */
  independent_question_ids: number[];
}

export const HEADING_STYLE_LABELS: Record<HeadingStyle, string> = {
  part: "Part",
  section: "Section",
  custom: "Custom heading",
};

export const NUMBERING_STYLE_LABELS: Record<NumberingStyle, string> = {
  roman: "Roman numerals (I, II, III)",
  arabic: "Arabic numerals (1, 2, 3)",
  none: "No automatic numbering",
};

export const SHARED_MATERIAL_LABELS: Record<SharedMaterialType, string> = {
  none: "None — instructions only",
  scenario: "Scenario or case study",
  passage: "Reading passage",
  table: "Table or dataset",
  diagram: "Diagram, image or chart",
  other: "Other shared content",
};

let keyCounter = 0;

export function createSectionKey(): string {
  keyCounter += 1;
  return `section-${Date.now()}-${keyCounter}`;
}

export function createEmptySection(): StructureSection {
  return {
    key: createSectionKey(),
    heading_style: "part",
    numbering_style: "roman",
    title: "",
    instructions: "",
    shared_material_type: "none",
    shared_material_content: "",
    media_references: [],
    question_ids: [],
  };
}

export function createEmptyStructure(): ExamStructure {
  return {
    instructions: "",
    sections: [],
    independent_question_ids: [],
  };
}

/** Roman numeral for a positive integer (mirrors the backend helper). */
export function toRoman(value: number): string {
  if (!Number.isFinite(value) || value < 1) return String(value);

  const map: Array<[string, number]> = [
    ["M", 1000],
    ["CM", 900],
    ["D", 500],
    ["CD", 400],
    ["C", 100],
    ["XC", 90],
    ["L", 50],
    ["XL", 40],
    ["X", 10],
    ["IX", 9],
    ["V", 5],
    ["IV", 4],
    ["I", 1],
  ];

  let remaining = Math.floor(value);
  let result = "";

  for (const [symbol, amount] of map) {
    while (remaining >= amount) {
      result += symbol;
      remaining -= amount;
    }
  }

  return result;
}

/**
 * Whether the teacher already typed a label or a number into the title.
 * Such a title is never numbered a second time.
 */
export function titleCarriesOwnNumber(title: string): boolean {
  const value = (title || "").trim();
  if (!value) return false;

  return (
    /^\s*(?:part|section)\b\s*[0-9ivxlcdm]*\s*[:.\-–—]?/i.test(value) ||
    /^\s*(?:[0-9]+|[ivxlcdm]+)\s*[.):\-–—]/i.test(value)
  );
}

/**
 * The heading a part/section is displayed with.
 *
 * @param position 1 based position of the item inside the exam.
 */
export function computeHeading(
  style: HeadingStyle,
  numbering: NumberingStyle,
  title: string,
  position: number,
): string {
  const cleanTitle = (title || "").trim();
  const prefix = style === "part" ? "Part" : style === "section" ? "Section" : "";

  if (numbering === "none") return cleanTitle;
  if (titleCarriesOwnNumber(cleanTitle)) return cleanTitle;

  const number = numbering === "roman" ? toRoman(position) : String(position);

  if (!prefix) {
    return cleanTitle ? `${number}: ${cleanTitle}` : number;
  }

  return cleanTitle ? `${prefix} ${number}: ${cleanTitle}` : `${prefix} ${number}`;
}

/**
 * The authoritative question order of an exam: the questions of every part
 * or section in order, then the independent questions.
 */
export function orderedQuestionIds(structure: ExamStructure): number[] {
  const ordered: number[] = [];
  const seen = new Set<number>();

  for (const section of structure.sections) {
    for (const questionId of section.question_ids) {
      if (seen.has(questionId)) continue;
      seen.add(questionId);
      ordered.push(questionId);
    }
  }

  for (const questionId of structure.independent_question_ids) {
    if (seen.has(questionId)) continue;
    seen.add(questionId);
    ordered.push(questionId);
  }

  return ordered;
}

/** Question number (1 based) per question id. */
export function computeQuestionNumbers(
  structure: ExamStructure,
): Map<number, number> {
  const numbers = new Map<number, number>();

  orderedQuestionIds(structure).forEach((questionId, index) => {
    numbers.set(questionId, index + 1);
  });

  return numbers;
}

/**
 * Format a list of question numbers as a range. Non contiguous questions are
 * never presented as a continuous range.
 */
export function formatQuestionRange(numbers: number[]): string {
  if (!numbers.length) return "";

  const sorted = [...numbers].sort((a, b) => a - b);
  const runs: Array<[number, number]> = [];

  let start = sorted[0];
  let previous = sorted[0];

  for (let index = 1; index < sorted.length; index += 1) {
    const current = sorted[index];

    if (current === previous + 1) {
      previous = current;
      continue;
    }

    runs.push([start, previous]);
    start = current;
    previous = current;
  }

  runs.push([start, previous]);

  return runs
    .map(([from, to]) => (from === to ? String(from) : `${from}–${to}`))
    .join(", ");
}

/** "Questions 1–5" / "Question 7" */
export function questionRangeLabel(numbers: number[]): string {
  const range = formatQuestionRange(numbers);
  if (!range) return "";

  const label = numbers.length === 1 ? "Question" : "Questions";
  return `${label} ${range}`;
}

/**
 * Build the API payload for the structure endpoint.
 */
export function toStructurePayload(structure: ExamStructure) {
  return {
    instructions: dedupeInstructionContent(structure.instructions || ""),
    sections: structure.sections.map((section, index) => ({
      id: section.id,
      heading_style: section.heading_style,
      numbering_style: section.numbering_style,
      title: section.title,
      instructions: dedupeInstructionContent(section.instructions || ""),
      shared_material_type: section.shared_material_type,
      shared_material_content: section.shared_material_content || "",
      media_references: section.media_references,
      question_ids: section.question_ids,
      order: index,
    })),
    independent_question_ids: structure.independent_question_ids,
  };
}

/**
 * Map the structure returned by the API onto the local model.
 */
export function fromStructurePayload(payload: any): ExamStructure {
  const sections: StructureSection[] = (payload?.sections || []).map(
    (section: any) => ({
      key: createSectionKey(),
      id: section.id,
      heading_style: section.heading_style || "part",
      numbering_style: section.numbering_style || "roman",
      title: section.title || "",
      instructions: dedupeInstructionContent(section.instructions || ""),
      shared_material_type: section.shared_material_type || "none",
      shared_material_content: section.shared_material_content || "",
      media_references: section.media_references || [],
      question_ids: (section.question_ids || []).map((id: number) => Number(id)),
    }),
  );

  return {
    instructions: dedupeInstructionContent(payload?.instructions || ""),
    sections,
    independent_question_ids: (payload?.independent_question_ids || []).map(
      (id: number) => Number(id),
    ),
  };
}
