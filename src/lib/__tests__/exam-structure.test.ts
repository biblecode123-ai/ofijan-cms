import { describe, it, expect } from "vitest";

import {
  computeHeading,
  computeQuestionNumbers,
  createEmptyStructure,
  formatQuestionRange,
  fromStructurePayload,
  orderedQuestionIds,
  questionRangeLabel,
  titleCarriesOwnNumber,
  toRoman,
  toStructurePayload,
  type ExamStructure,
  type StructureSection,
} from "@/lib/exam-structure";

function section(overrides: Partial<StructureSection> = {}): StructureSection {
  return {
    key: `key-${Math.random()}`,
    heading_style: "part",
    numbering_style: "roman",
    title: "",
    instructions: "",
    shared_material_type: "none",
    shared_material_content: "",
    media_references: [],
    question_ids: [],
    ...overrides,
  };
}

describe("exam structure headings", () => {
  it("numbers parts with roman numerals", () => {
    expect(computeHeading("part", "roman", "Reading Comprehension", 1)).toBe(
      "Part I: Reading Comprehension"
    );
    expect(computeHeading("part", "roman", "Reading Comprehension", 4)).toBe(
      "Part IV: Reading Comprehension"
    );
  });

  it("numbers sections with arabic numerals", () => {
    expect(computeHeading("section", "arabic", "Algebra", 2)).toBe(
      "Section 2: Algebra"
    );
  });

  it("uses a custom heading without a part or section prefix", () => {
    expect(computeHeading("custom", "arabic", "Case study", 3)).toBe(
      "3: Case study"
    );
  });

  it("never numbers a heading twice", () => {
    expect(computeHeading("part", "roman", "Part 3: Algebra", 1)).toBe(
      "Part 3: Algebra"
    );
    expect(computeHeading("section", "arabic", "2. Geometry", 1)).toBe(
      "2. Geometry"
    );
    expect(titleCarriesOwnNumber("Section IV: Numbers")).toBe(true);
    expect(titleCarriesOwnNumber("Reading Comprehension")).toBe(false);
  });

  it("supports headings without automatic numbering", () => {
    expect(computeHeading("part", "none", "Reading Comprehension", 1)).toBe(
      "Reading Comprehension"
    );
  });

  it("never produces a generic group label", () => {
    const headings = [
      computeHeading("part", "roman", "Reading", 1),
      computeHeading("section", "arabic", "Algebra", 2),
      computeHeading("custom", "arabic", "Case study", 3),
    ];

    for (const heading of headings) {
      expect(heading).not.toMatch(/group/i);
      expect(heading).not.toMatch(/question group/i);
    }
  });
});

describe("exam structure ordering", () => {
  const structure: ExamStructure = {
    instructions: "<p>Answer every question.</p>",
    sections: [
      section({ title: "Reading", question_ids: [11, 12, 13] }),
      section({
        title: "Algebra",
        heading_style: "section",
        question_ids: [21, 22],
      }),
    ],
    independent_question_ids: [31, 32],
  };

  it("keeps the section questions before the independent ones", () => {
    expect(orderedQuestionIds(structure)).toEqual([11, 12, 13, 21, 22, 31, 32]);
  });

  it("numbers the questions from 1 in the authoritative order", () => {
    const numbers = computeQuestionNumbers(structure);
    expect(numbers.get(11)).toBe(1);
    expect(numbers.get(13)).toBe(3);
    expect(numbers.get(21)).toBe(4);
    expect(numbers.get(31)).toBe(6);
    expect(numbers.get(32)).toBe(7);
  });

  it("ignores a question that is listed twice", () => {
    const duplicated: ExamStructure = {
      ...structure,
      independent_question_ids: [11, 31],
    };
    expect(orderedQuestionIds(duplicated)).toEqual([11, 12, 13, 21, 22, 31]);
  });
});

describe("question range labels", () => {
  it("formats a contiguous range", () => {
    expect(formatQuestionRange([1, 2, 3, 4, 5])).toBe("1–5");
    expect(questionRangeLabel([1, 2, 3, 4, 5])).toBe("Questions 1–5");
  });

  it("keeps gaps visible", () => {
    expect(formatQuestionRange([1, 2, 5])).toBe("1–2, 5");
    expect(questionRangeLabel([7])).toBe("Question 7");
  });
});

describe("structure payload", () => {
  it("serialises the sections in order", () => {
    const structure: ExamStructure = {
      instructions: "<p>Read carefully.</p>",
      sections: [
        section({ title: "Reading", question_ids: [11], shared_material_type: "passage" }),
        section({ title: "Algebra", heading_style: "section", question_ids: [21] }),
      ],
      independent_question_ids: [31],
    };

    const payload = toStructurePayload(structure);

    expect(payload.instructions).toBe("<p>Read carefully.</p>");
    expect(payload.sections).toHaveLength(2);
    expect(payload.sections[0].order).toBe(0);
    expect(payload.sections[1].order).toBe(1);
    expect(payload.sections[0].shared_material_type).toBe("passage");
    expect(payload.independent_question_ids).toEqual([31]);
  });

  it("maps the API response back onto the local model", () => {
    const restored = fromStructurePayload({
      instructions: "<p>Hello</p>",
      sections: [
        {
          id: 7,
          heading_style: "section",
          numbering_style: "arabic",
          title: "Algebra",
          instructions: "Solve them.",
          shared_material_type: "passage",
          shared_material_content: "<p>The passage</p>",
          media_references: [{ url: "/storage/a.png" }],
          question_ids: ["21", 22],
        },
      ],
      independent_question_ids: ["31"],
    });

    expect(restored.instructions).toBe("<p>Hello</p>");
    expect(restored.sections[0].id).toBe(7);
    expect(restored.sections[0].question_ids).toEqual([21, 22]);
    expect(restored.sections[0].media_references).toHaveLength(1);
    expect(restored.independent_question_ids).toEqual([31]);
    expect(restored.sections[0].key).toBeTruthy();
  });

  it("survives an empty response", () => {
    const restored = fromStructurePayload(null);
    expect(restored).toEqual(createEmptyStructure());
  });
});

describe("roman numerals", () => {
  it("converts the numbers a part heading can reach", () => {
    expect(toRoman(1)).toBe("I");
    expect(toRoman(4)).toBe("IV");
    expect(toRoman(9)).toBe("IX");
    expect(toRoman(14)).toBe("XIV");
  });
});
