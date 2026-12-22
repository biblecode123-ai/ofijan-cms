/**
 * Per-course curriculum import: chapters, topics and sub-topics only.
 *
 * The Laravel importer works on a full curriculum document with one course
 * entry. To import chapters into a course that already exists, we wrap the
 * parsed JSON in a document that carries the target course's own code and
 * name. The importer then matches that existing course, skips it with the
 * "create" strategy, and only adds the chapters, topics and sub-topics that
 * are missing.
 *
 * This file has no framework imports so it can be unit-tested on its own.
 */

export interface CourseImportCourse {
  id?: number;
  name: string;
  code?: string | null;
  description?: string | null;
  credit_hours?: number | null;
  is_active?: boolean;
}

export interface CourseImportDepartment {
  id?: number | null;
  name?: string | null;
}

function norm(value: unknown): string {
  return String(value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

function chaptersOfEntry(entry: any): any[] | null {
  if (!entry || typeof entry !== "object") return null;
  if (Array.isArray(entry.chapters)) return entry.chapters;
  if (entry.course && Array.isArray(entry.course.chapters)) return entry.course.chapters;
  return null;
}

/**
 * Finds the chapter list for the target course inside a parsed JSON file.
 * Accepts a full curriculum document, a course entry list, a single course
 * entry, or a bare `{ chapters: [...] }` / `{ course: { chapters: [...] } }`.
 */
export function extractChaptersForCourse(parsed: any, course: CourseImportCourse): any[] {
  if (!parsed || typeof parsed !== "object") {
    throw new Error("The file must contain a JSON object or array.");
  }

  let entries: any[] | null = null;
  if (Array.isArray(parsed)) {
    entries = parsed;
  } else if (Array.isArray(parsed.curriculum)) {
    entries = parsed.curriculum;
  } else if (Array.isArray(parsed.courses)) {
    entries = parsed.courses;
  }

  if (entries) {
    const targetCode = norm(course.code);
    const targetName = norm(course.name);
    const matches = (entry: any) => {
      if (!entry || typeof entry !== "object") return false;
      const c = entry.course && typeof entry.course === "object" ? entry.course : entry;
      const code = norm(c.code ?? c.course_code);
      const name = norm(c.name ?? c.course_name);
      return Boolean((targetCode && code && code === targetCode) || (targetName && name && name === targetName));
    };

    const matching = entries.filter(matches);
    if (matching.length === 0) {
      // A bare array of chapters ({ name, topics, ... }) is also accepted.
      const looksLikeChapters =
        entries.length > 0 &&
        entries.every(
          (e) => e && typeof e === "object" && !("course" in e) && !("chapters" in e) && ("topics" in e || "subtopics" in e)
        );
      if (looksLikeChapters) return entries;
      throw new Error(
        `This file has no course entry that matches "${course.name}". Use a file for this course or a chapters/topics/subtopics file.`
      );
    }
    // One course entry can list chapters once; merge duplicates if a file
    // repeats the same course entry with different chapters.
    return matching.flatMap((entry) => chaptersOfEntry(entry) ?? []);
  }

  if (Array.isArray(parsed.chapters)) return parsed.chapters;
  if (parsed.course && Array.isArray(parsed.course.chapters)) return parsed.course.chapters;

  throw new Error("No chapters found in this file. Add a \"chapters\" array with topics and subtopics.");
}

/**
 * Builds the curriculum document sent to POST /curriculum/import/department/{id}
 * for a single existing course. The course identity always comes from the
 * target course, so the backend never creates a second course.
 */
export function buildCourseImportDocument(
  parsed: any,
  course: CourseImportCourse,
  department?: CourseImportDepartment | null
): any {
  if (!course?.name) {
    throw new Error("The target course has no name.");
  }

  const chapters = extractChaptersForCourse(parsed, course);
  if (chapters.length === 0) {
    throw new Error("No chapters found in this file.");
  }

  const deptId = department?.id != null ? Number(department.id) : null;

  return {
    type: "ofijan_curriculum",
    schema_version: "1.0",
    scope: course.id != null ? { type: "course", course_id: Number(course.id) } : { type: "course" },
    department: {
      ...(deptId != null ? { id: deptId } : {}),
      name: department?.name || "",
    },
    curriculum: [
      {
        course: {
          code: course.code || "",
          name: course.name,
          description: course.description ?? null,
          credit_hours: course.credit_hours ?? null,
          is_active: course.is_active !== false,
          ...(deptId != null ? { department_ids: [deptId] } : {}),
        },
        chapters,
      },
    ],
  };
}

/** A downloadable template for per-course chapter/topic/subtopic import. */
export function buildCourseImportTemplate(course: CourseImportCourse): any {
  return {
    type: "ofijan_curriculum",
    schema_version: "1.0",
    scope: { type: "course" },
    course: {
      code: course?.code || "COURSE101",
      name: course?.name || "Sample Course Name",
    },
    chapters: [
      {
        name: "Chapter 1: Sample Chapter",
        order_index: 1,
        description: "Chapter overview.",
        topics: [
          {
            name: "Topic 1.1: Sample Topic",
            order_index: 1,
            description: "Topic details.",
            subtopics: [
              {
                name: "Subtopic 1.1.1: Sample Subtopic",
                order_index: 1,
                description: "Subtopic notes.",
              },
            ],
          },
        ],
      },
    ],
  };
}
