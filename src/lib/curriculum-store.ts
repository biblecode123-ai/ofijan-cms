/**
 * In-Memory & Stateful Curriculum Store for Ofijan CMS.
 * Manages courses, chapters, topics, subtopics, and curriculum import/export/validation.
 */

import fs from "fs";
import path from "path";

export interface CourseModel {
  id: number;
  department_id: number;
  code: string;
  name: string;
  description: string;
  credit_hours: number | null;
  year_level: number | null;
  semester: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ChapterModel {
  id: number;
  course_id: number;
  name: string;
  order_index: number;
  description: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface TopicModel {
  id: number;
  chapter_id: number;
  topic_name: string;
  order_index: number;
  description: string;
  created_at: string;
  updated_at: string;
}

export interface SubtopicModel {
  id: number;
  topic_id: number;
  title: string;
  order_index: number;
  content: string;
  created_at: string;
  updated_at: string;
}

export function cleanCurriculumName(name: string): string {
  if (!name || typeof name !== "string") return "";
  let cleaned = name.trim();

  // Strip explicit structural prefix words with numbers e.g. "Chapter 1:", "Topic 1.1:", "Subtopic 1.1.1:", "Ch. 1 -", etc.
  cleaned = cleaned.replace(/^\s*(?:chapter|ch\.?|topic|tp\.?|subtopic|sub\.?)\s*\d+(?:\.\d+)*\s*[:\-\—]?\s*/i, "");

  // Strip numeric numbering prefixes like "1.1 ", "1.1.1 ", "2.3 — ", "1. Introduction"
  cleaned = cleaned.replace(/^\s*(?:\d+(?:\.\d+)+|\d+\.)\s*[:\-\—]?\s*/, "");

  cleaned = cleaned.trim();
  return cleaned.length > 0 ? cleaned : name.trim();
}

/**
 * Canonical key for curriculum matching: incoming and stored names are cleaned
 * the same way, so a stored row that still carries a "Chapter 1:" / "2.3"
 * prefix matches its cleaned counterpart instead of being duplicated.
 */
export function curriculumMatchKey(name: unknown): string {
  return cleanCurriculumName(String(name ?? "")).replace(/\s+/g, " ").trim().toLowerCase();
}

function sameCurriculumCode(left: unknown, right: unknown): boolean {
  const a = String(left ?? "").trim().toLowerCase();
  const b = String(right ?? "").trim().toLowerCase();
  return a !== "" && a === b;
}

// In-memory data collections with initial seed data for departments 6, 50, 821
const courses: CourseModel[] = [
  {
    id: 1,
    department_id: 6,
    code: "ACC101",
    name: "Financial Accounting I",
    description: "Introduction to financial accounting principles and statements.",
    credit_hours: 3,
    year_level: 1,
    semester: 1,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 2,
    department_id: 50,
    code: "FIN201",
    name: "Corporate Finance",
    description: "Advanced financial management and valuation.",
    credit_hours: 4,
    year_level: 2,
    semester: 1,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 3,
    department_id: 821,
    code: "CS301",
    name: "Data Structures and Algorithms",
    description: "Core algorithms and data structures in software engineering.",
    credit_hours: 3,
    year_level: 3,
    semester: 1,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

const chapters: ChapterModel[] = [
  {
    id: 1,
    course_id: 1,
    name: "Chapter 1: Accounting Cycle",
    order_index: 1,
    description: "The complete accounting cycle from transactions to financial statements.",
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 2,
    course_id: 2,
    name: "Chapter 1: Time Value of Money",
    order_index: 1,
    description: "Present and future values, annuities, and discounting.",
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 3,
    course_id: 3,
    name: "Chapter 1: Trees and Graphs",
    order_index: 1,
    description: "Hierarchical data structures and graph traversal algorithms.",
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

const topics: TopicModel[] = [
  {
    id: 1,
    chapter_id: 1,
    topic_name: "Topic 1.1: Journal Entries",
    order_index: 1,
    description: "Recording business transactions using debits and credits.",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 2,
    chapter_id: 2,
    topic_name: "Topic 2.1: Compounding Interest",
    order_index: 1,
    description: "Calculating compound interest over multiple periods.",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 3,
    chapter_id: 3,
    topic_name: "Topic 3.1: Binary Search Trees",
    order_index: 1,
    description: "BST operations including insertion, deletion, and search.",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

const subtopics: SubtopicModel[] = [
  {
    id: 1,
    topic_id: 1,
    title: "Subtopic 1.1.1: T-Accounts",
    order_index: 1,
    content: "Visualizing ledger accounts with T-accounts.",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 2,
    topic_id: 1,
    title: "Subtopic 1.1.2: Trial Balance",
    order_index: 2,
    content: "Preparing a trial balance report.",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

let nextCourseId = 100;
let nextChapterId = 100;
let nextTopicId = 100;
let nextSubtopicId = 100;

/**
 * The curriculum module is served by this in-process store (the deployed
 * backend exposes no /curriculum/* routes), so state has to survive a dev
 * reload — otherwise a successful import silently disappears and the next
 * upload "creates" everything again.
 */
const CURRICULUM_CACHE_PATH = path.join(process.cwd(), ".curriculum-store-cache.json");
const MUTATING_METHODS = new Set([
  "createCourse", "updateCourse", "deleteCourse",
  "createChapter", "updateChapter", "deleteChapter",
  "createTopic", "updateTopic", "deleteTopic",
  "createSubtopic", "updateSubtopic", "deleteSubtopic",
  "importCurriculum",
]);

function isTestEnv(): boolean {
  return process.env.NODE_ENV === "test" || !!process.env.VITEST;
}

function hydrateFromDisk(): void {
  if (isTestEnv()) return;
  try {
    if (!fs.existsSync(CURRICULUM_CACHE_PATH)) return;
    const parsed = JSON.parse(fs.readFileSync(CURRICULUM_CACHE_PATH, "utf-8"));
    if (!parsed || typeof parsed !== "object") return;
    if (Array.isArray(parsed.courses)) courses.splice(0, courses.length, ...parsed.courses);
    if (Array.isArray(parsed.chapters)) chapters.splice(0, chapters.length, ...parsed.chapters);
    if (Array.isArray(parsed.topics)) topics.splice(0, topics.length, ...parsed.topics);
    if (Array.isArray(parsed.subtopics)) subtopics.splice(0, subtopics.length, ...parsed.subtopics);
    const counters = parsed.counters ?? {};
    nextCourseId = Number(counters.course ?? nextCourseId);
    nextChapterId = Number(counters.chapter ?? nextChapterId);
    nextTopicId = Number(counters.topic ?? nextTopicId);
    nextSubtopicId = Number(counters.subtopic ?? nextSubtopicId);
  } catch {
    // A corrupt cache must never stop the module from loading its seed data.
  }
}

function writeStateToDisk(): void {
  if (isTestEnv()) return;
  try {
    fs.writeFileSync(
      CURRICULUM_CACHE_PATH,
      JSON.stringify({
        version: 1,
        courses,
        chapters,
        topics,
        subtopics,
        counters: {
          course: nextCourseId,
          chapter: nextChapterId,
          topic: nextTopicId,
          subtopic: nextSubtopicId,
        },
      })
    );
  } catch {
    // ignore write errors (read-only filesystem, etc.)
  }
}

let persistTimer: ReturnType<typeof setTimeout> | null = null;

/** Debounced so a 3000-subtopic import writes the file once, not 3000 times. */
function schedulePersist(): void {
  if (isTestEnv() || persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    writeStateToDisk();
  }, 200);
}

hydrateFromDisk();

export function normalizeEntry(item: any): any {
  if (!item) return { course: {}, chapters: [] };
  if (item.course && typeof item.course === 'object') {
    return {
      course: item.course,
      chapters: item.chapters || item.course.chapters || []
    };
  }
  if (item.name || item.code || item.title) {
    const { chapters, topics, subtopics, ...courseProps } = item;
    return {
      course: courseProps,
      chapters: chapters || []
    };
  }
  return { course: item.course || {}, chapters: item.chapters || [] };
}

export function normalizeCurriculumEntries(payload: any): any[] {
  if (!payload) return [];
  if (Array.isArray(payload)) {
    return payload.map(item => normalizeEntry(item));
  }
  if (Array.isArray(payload.curriculum)) {
    return payload.curriculum.map((item: any) => normalizeEntry(item));
  }
  if (Array.isArray(payload.courses)) {
    const deptId = payload.department_id || payload.department?.id || 1;
    return payload.courses.map((course: any) => ({
      course: { ...course, department_id: deptId },
      chapters: course.chapters || []
    }));
  }
  if (Array.isArray(payload.chapters)) {
    const courseId = Number(payload.course_id || payload.course?.id || 1);
    const courseObj = payload.course || { id: courseId, name: `Course #${courseId}` };
    return [{
      course: courseObj,
      chapters: payload.chapters
    }];
  }
  if (Array.isArray(payload.topics)) {
    const chapterId = Number(payload.chapter_id || payload.chapter?.id || 1);
    const chapterObj = payload.chapter || { id: chapterId, name: `Chapter #${chapterId}` };
    return [{
      course: { id: 1, name: "Target Course" },
      chapters: [{
        ...chapterObj,
        topics: payload.topics
      }]
    }];
  }
  if (Array.isArray(payload.subtopics)) {
    const topicId = Number(payload.topic_id || payload.topic?.id || 1);
    const topicObj = payload.topic || { id: topicId, topic_name: `Topic #${topicId}` };
    return [{
      course: { id: 1, name: "Target Course" },
      chapters: [{
        id: 1,
        name: "Target Chapter",
        topics: [{
          ...topicObj,
          subtopics: payload.subtopics
        }]
      }]
    }];
  }
  if (payload.course || payload.name || payload.code || payload.title) {
    return [normalizeEntry(payload)];
  }
  return [];
}

const curriculumStoreCore = {
  // Courses CRUD
  getCourses(filters?: { department_id?: number; search?: string; year_level?: number; semester?: number; is_active?: boolean; page?: number; per_page?: number }) {
    let list = [...courses];
    if (filters?.department_id) {
      list = list.filter(c => Number(c.department_id) === Number(filters.department_id));
    }
    if (filters?.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(c => (c.name?.toLowerCase().includes(q) || c.code?.toLowerCase().includes(q) || c.description?.toLowerCase().includes(q)));
    }
    if (filters?.year_level !== undefined && filters.year_level !== null) {
      list = list.filter(c => Number(c.year_level) === Number(filters.year_level));
    }
    if (filters?.semester !== undefined && filters.semester !== null) {
      list = list.filter(c => Number(c.semester) === Number(filters.semester));
    }
    if (filters?.is_active !== undefined) {
      list = list.filter(c => Boolean(c.is_active) === Boolean(filters.is_active));
    }

    const page = filters?.page || 1;
    const perPage = filters?.per_page || 20;
    const total = list.length;
    const start = (page - 1) * perPage;
    const data = list.slice(start, start + perPage);

    return {
      data,
      current_page: page,
      per_page: perPage,
      total,
      last_page: Math.ceil(total / perPage) || 1,
    };
  },

  getCourseById(id: number) {
    return courses.find(c => Number(c.id) === Number(id)) || null;
  },

  createCourse(data: any) {
    const requestedId = data.id !== undefined ? Number(data.id) : undefined;
    const id = requestedId !== undefined ? requestedId : ++nextCourseId;
    if (requestedId !== undefined && requestedId >= nextCourseId) {
      nextCourseId = requestedId + 1;
    }
    const newCourse: CourseModel = {
      id,
      department_id: Number(data.department_id || data.department_ids?.[0] || 1),
      code: data.code || `CRS${id}`,
      name: data.name || "Untitled Course",
      description: data.description || "",
      credit_hours: data.credit_hours !== undefined ? Number(data.credit_hours) : 3,
      year_level: data.year_level !== undefined ? Number(data.year_level) : 1,
      semester: data.semester !== undefined ? Number(data.semester) : 1,
      is_active: data.is_active !== false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    courses.push(newCourse);
    return newCourse;
  },

  updateCourse(id: number, data: any) {
    const idx = courses.findIndex(c => Number(c.id) === Number(id));
    if (idx === -1) return null;
    courses[idx] = {
      ...courses[idx],
      ...(data.department_id !== undefined ? { department_id: Number(data.department_id) } : {}),
      ...(data.code !== undefined ? { code: data.code } : {}),
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.credit_hours !== undefined ? { credit_hours: Number(data.credit_hours) } : {}),
      ...(data.year_level !== undefined ? { year_level: Number(data.year_level) } : {}),
      ...(data.semester !== undefined ? { semester: Number(data.semester) } : {}),
      ...(data.is_active !== undefined ? { is_active: Boolean(data.is_active) } : {}),
      updated_at: new Date().toISOString(),
    };
    return courses[idx];
  },

  deleteCourse(id: number) {
    const idx = courses.findIndex(c => Number(c.id) === Number(id));
    if (idx === -1) return false;
    courses.splice(idx, 1);
    // Cascade delete chapters, topics, subtopics
    const chs = chapters.filter(ch => Number(ch.course_id) === Number(id));
    for (const ch of chs) {
      curriculumStore.deleteChapter(ch.id);
    }
    return true;
  },

  // Chapters CRUD
  getChapters(course_id?: number) {
    let list = [...chapters];
    if (course_id !== undefined) {
      list = list.filter(ch => Number(ch.course_id) === Number(course_id));
    }
    // Chapters embed their topic count so a chapter list can show a summary
    // without loading every topic first.
    return list.map(ch => ({
      ...ch,
      topics_count: topics.filter(tp => Number(tp.chapter_id) === Number(ch.id)).length,
    }));
  },

  getChapterById(id: number) {
    return chapters.find(ch => Number(ch.id) === Number(id)) || null;
  },

  createChapter(data: any) {
    const rawName = data.name || "Untitled Chapter";
    const cleanedName = cleanCurriculumName(rawName);
    const requestedId = data.id !== undefined ? Number(data.id) : undefined;
    const id = requestedId !== undefined ? requestedId : ++nextChapterId;
    if (requestedId !== undefined && requestedId >= nextChapterId) {
      nextChapterId = requestedId + 1;
    }
    const newChapter: ChapterModel = {
      id,
      course_id: Number(data.course_id),
      name: cleanedName,
      order_index: data.order_index !== undefined ? Number(data.order_index) : 1,
      description: data.description || "",
      is_active: data.is_active !== false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    chapters.push(newChapter);
    return newChapter;
  },

  updateChapter(id: number, data: any) {
    const idx = chapters.findIndex(ch => Number(ch.id) === Number(id));
    if (idx === -1) return null;
    const cleanedName = data.name !== undefined ? cleanCurriculumName(data.name) : chapters[idx].name;
    chapters[idx] = {
      ...chapters[idx],
      ...(cleanedName !== undefined ? { name: cleanedName } : {}),
      ...(data.order_index !== undefined ? { order_index: Number(data.order_index) } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.is_active !== undefined ? { is_active: Boolean(data.is_active) } : {}),
      updated_at: new Date().toISOString(),
    };
    return chapters[idx];
  },

  deleteChapter(id: number) {
    const idx = chapters.findIndex(ch => Number(ch.id) === Number(id));
    if (idx === -1) return false;
    chapters.splice(idx, 1);
    const tps = topics.filter(tp => Number(tp.chapter_id) === Number(id));
    for (const tp of tps) {
      curriculumStore.deleteTopic(tp.id);
    }
    return true;
  },

  // Topics CRUD
  getTopics(chapter_id?: number) {
    let list = [...topics];
    if (chapter_id !== undefined) {
      list = list.filter(tp => Number(tp.chapter_id) === Number(chapter_id));
    }
    return list;
  },

  getTopicById(id: number) {
    return topics.find(tp => Number(tp.id) === Number(id)) || null;
  },

  createTopic(data: any) {
    const rawName = data.topic_name || data.name || "Untitled Topic";
    const cleanedName = cleanCurriculumName(rawName);
    const requestedId = data.id !== undefined ? Number(data.id) : undefined;
    const id = requestedId !== undefined ? requestedId : ++nextTopicId;
    if (requestedId !== undefined && requestedId >= nextTopicId) {
      nextTopicId = requestedId + 1;
    }
    const newTopic: TopicModel = {
      id,
      chapter_id: Number(data.chapter_id),
      topic_name: cleanedName,
      order_index: data.order_index !== undefined ? Number(data.order_index) : 1,
      description: data.description || "",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    topics.push(newTopic);
    return newTopic;
  },

  updateTopic(id: number, data: any) {
    const idx = topics.findIndex(tp => Number(tp.id) === Number(id));
    if (idx === -1) return null;
    const rawName = data.topic_name !== undefined ? data.topic_name : (data.name !== undefined ? data.name : undefined);
    const cleanedName = rawName !== undefined ? cleanCurriculumName(rawName) : topics[idx].topic_name;
    topics[idx] = {
      ...topics[idx],
      ...(cleanedName !== undefined ? { topic_name: cleanedName } : {}),
      ...(data.order_index !== undefined ? { order_index: Number(data.order_index) } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      updated_at: new Date().toISOString(),
    };
    return topics[idx];
  },

  deleteTopic(id: number) {
    const idx = topics.findIndex(tp => Number(tp.id) === Number(id));
    if (idx === -1) return false;
    topics.splice(idx, 1);
    const subs = subtopics.filter(sub => Number(sub.topic_id) === Number(id));
    for (const sub of subs) {
      curriculumStore.deleteSubtopic(sub.id);
    }
    return true;
  },

  // Subtopics CRUD
  getSubtopics(topic_id?: number) {
    let list = [...subtopics];
    if (topic_id !== undefined) {
      list = list.filter(sub => Number(sub.topic_id) === Number(topic_id));
    }
    return list;
  },

  getSubtopicById(id: number) {
    return subtopics.find(sub => Number(sub.id) === Number(id)) || null;
  },

  createSubtopic(data: any) {
    const rawTitle = data.title || data.name || "Untitled Subtopic";
    const cleanedTitle = cleanCurriculumName(rawTitle);
    const requestedId = data.id !== undefined ? Number(data.id) : undefined;
    const id = requestedId !== undefined ? requestedId : ++nextSubtopicId;
    if (requestedId !== undefined && requestedId >= nextSubtopicId) {
      nextSubtopicId = requestedId + 1;
    }
    const newSub: SubtopicModel = {
      id,
      topic_id: Number(data.topic_id),
      title: cleanedTitle,
      order_index: data.order_index !== undefined ? Number(data.order_index) : 1,
      content: data.content || data.description || "",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    subtopics.push(newSub);
    return newSub;
  },

  updateSubtopic(id: number, data: any) {
    const idx = subtopics.findIndex(sub => Number(sub.id) === Number(id));
    if (idx === -1) return null;
    const rawTitle = data.title !== undefined ? data.title : (data.name !== undefined ? data.name : undefined);
    const cleanedTitle = rawTitle !== undefined ? cleanCurriculumName(rawTitle) : subtopics[idx].title;
    subtopics[idx] = {
      ...subtopics[idx],
      ...(cleanedTitle !== undefined ? { title: cleanedTitle } : {}),
      ...(data.order_index !== undefined ? { order_index: Number(data.order_index) } : {}),
      ...(data.content !== undefined ? { content: data.content } : {}),
      ...(data.description !== undefined ? { content: data.description } : {}),
      updated_at: new Date().toISOString(),
    };
    return subtopics[idx];
  },

  deleteSubtopic(id: number) {
    const idx = subtopics.findIndex(sub => Number(sub.id) === Number(id));
    if (idx === -1) return false;
    subtopics.splice(idx, 1);
    return true;
  },

  // Validate Import
  validateImport(payload: any, department_id?: number) {
    const errors: { path: string; message: string }[] = [];
    const warnings: { path: string; message: string }[] = [];
    const duplicates: { path: string; level: string; name: string; existing_id: number; match: string }[] = [];

    if (!payload || typeof payload !== "object") {
      errors.push({ path: "$", message: "Payload must be a valid JSON object" });
      return { valid: false, schema_version: null, totals: { courses: 0, chapters: 0, topics: 0, subtopics: 0 }, errors, warnings, duplicates };
    }

    if (payload.type && payload.type !== "ofijan_curriculum") {
      warnings.push({ path: "type", message: `Document type "${payload.type}" is not standard "ofijan_curriculum"` });
    }

    const schemaVersion = payload.schema_version || "1.0";
    const curriculum = normalizeCurriculumEntries(payload);
    if (!Array.isArray(curriculum) || curriculum.length === 0) {
      errors.push({ path: "curriculum", message: "Curriculum must be an array of course entries or courses" });
      return { valid: false, schema_version: schemaVersion, totals: { courses: 0, chapters: 0, topics: 0, subtopics: 0 }, errors, warnings, duplicates };
    }

    const totals = { courses: 0, chapters: 0, topics: 0, subtopics: 0 };

    curriculum.forEach((entry: any, cIdx: number) => {
      const cPath = `curriculum[${cIdx}]`;
      const course = entry?.course;
      if (!course || !course.name) {
        errors.push({ path: `${cPath}.course.name`, message: "Course name is required" });
      } else {
        totals.courses += 1;
        // Check duplicate in store
        const deptId = department_id || course.department_id || payload?.department?.id || 1;
        const courseKey = curriculumMatchKey(course.name);
        const existing = courses.find(
          (c) =>
            Number(c.department_id) === Number(deptId) &&
            (sameCurriculumCode(c.code, course.code) || curriculumMatchKey(c.name) === courseKey)
        );
        if (existing) {
          duplicates.push({
            path: `${cPath}.course`,
            level: "course",
            name: course.name,
            existing_id: existing.id,
            match: sameCurriculumCode(existing.code, course.code) ? "code" : "name",
          });
        }
      }

      const chaptersList = entry?.chapters;
      if (Array.isArray(chaptersList)) {
        chaptersList.forEach((chap: any, chIdx: number) => {
          const chPath = `${cPath}.chapters[${chIdx}]`;
          if (!chap.name) {
            errors.push({ path: `${chPath}.name`, message: "Chapter name is required" });
          } else {
            totals.chapters += 1;
          }

          const topicsList = chap?.topics;
          if (Array.isArray(topicsList)) {
            topicsList.forEach((top: any, tpIdx: number) => {
              const tpPath = `${chPath}.topics[${tpIdx}]`;
              const topName = top?.name || top?.topic_name;
              if (!topName) {
                errors.push({ path: `${tpPath}.name`, message: "Topic name is required" });
              } else {
                totals.topics += 1;
              }

              const subtopicsList = top?.subtopics;
              if (Array.isArray(subtopicsList)) {
                subtopicsList.forEach((sub: any, subIdx: number) => {
                  const subPath = `${tpPath}.subtopics[${subIdx}]`;
                  const subTitle = sub?.title || sub?.name;
                  if (!subTitle) {
                    errors.push({ path: `${subPath}.name`, message: "Subtopic name is required" });
                  } else {
                    totals.subtopics += 1;
                  }
                });
              }
            });
          }
        });
      }
    });

    const dupCount = duplicates.length;
    const strategy_preview = {
      create_only: {
        created: { ...totals, courses: Math.max(0, totals.courses - dupCount) },
        updated: { courses: 0, chapters: 0, topics: 0, subtopics: 0 },
        skipped: { courses: dupCount, chapters: 0, topics: 0, subtopics: 0 },
      },
      update_existing: {
        created: { ...totals, courses: Math.max(0, totals.courses - dupCount) },
        updated: { courses: dupCount, chapters: 0, topics: 0, subtopics: 0 },
        skipped: { courses: 0, chapters: 0, topics: 0, subtopics: 0 },
      },
      replace: {
        created: { ...totals },
        updated: { courses: 0, chapters: 0, topics: 0, subtopics: 0 },
        skipped: { courses: 0, chapters: 0, topics: 0, subtopics: 0 },
      },
      create: {
        created: { ...totals, courses: Math.max(0, totals.courses - dupCount) },
        updated: { courses: 0, chapters: 0, topics: 0, subtopics: 0 },
        skipped: { courses: dupCount, chapters: 0, topics: 0, subtopics: 0 },
      },
      skip: {
        created: { ...totals, courses: Math.max(0, totals.courses - dupCount) },
        updated: { courses: 0, chapters: 0, topics: 0, subtopics: 0 },
        skipped: { courses: dupCount, chapters: 0, topics: 0, subtopics: 0 },
      },
      update: {
        created: { ...totals, courses: Math.max(0, totals.courses - dupCount) },
        updated: { courses: dupCount, chapters: 0, topics: 0, subtopics: 0 },
        skipped: { courses: 0, chapters: 0, topics: 0, subtopics: 0 },
      },
    };

    return {
      valid: errors.length === 0,
      schema_version: schemaVersion,
      totals,
      errors,
      warnings,
      duplicates,
      strategy_preview,
    };
  },

  // Import Curriculum
  importCurriculum(payload: any, strategy: string = "create_only", department_id?: number) {
    const snapshotCourses = JSON.parse(JSON.stringify(courses));
    const snapshotChapters = JSON.parse(JSON.stringify(chapters));
    const snapshotTopics = JSON.parse(JSON.stringify(topics));
    const snapshotSubtopics = JSON.parse(JSON.stringify(subtopics));
    const snapshotNextCourseId = nextCourseId;
    const snapshotNextChapterId = nextChapterId;
    const snapshotNextTopicId = nextTopicId;
    const snapshotNextSubtopicId = nextSubtopicId;

    try {
      const validation = curriculumStore.validateImport(payload, department_id);
      if (!validation.valid && strategy !== "preview" && strategy !== "preview_only") {
        throw new Error(`Curriculum validation failed: ${validation.errors.map(e => e.message).join(", ")}`);
      }

      if (strategy === "preview" || strategy === "preview_only") {
        return {
          success: true,
          strategy,
          preview: validation.strategy_preview,
          totals: validation.totals,
        };
      }

      const entries = normalizeCurriculumEntries(payload);
      const deptId = Number(department_id || payload?.department?.id || 1);

      if (strategy === "replace") {
        const deptCourses = courses.filter(c => Number(c.department_id) === deptId);
        for (const dc of deptCourses) {
          curriculumStore.deleteCourse(dc.id);
        }
      }

      const created = { courses: 0, chapters: 0, topics: 0, subtopics: 0 };
      const updated = { courses: 0, chapters: 0, topics: 0, subtopics: 0 };
      const skipped = { courses: 0, chapters: 0, topics: 0, subtopics: 0 };

      for (const entry of entries) {
        const cData = entry?.course;
        if (!cData || !cData.name) continue;

        const cleanCourseName = cleanCurriculumName(cData.name);
        const courseKey = curriculumMatchKey(cData.name);
        const explicitCourseId = payload.course_id ? Number(payload.course_id) : (cData.id ? Number(cData.id) : undefined);
        const existingCourse = explicitCourseId
          ? courses.find(c => Number(c.id) === explicitCourseId)
          : courses.find(
              (c) =>
                Number(c.department_id) === deptId &&
                (sameCurriculumCode(c.code, cData.code) || curriculumMatchKey(c.name) === courseKey)
            );

        let courseId: number;

        if (existingCourse) {
          if (strategy === "update" || strategy === "update_existing") {
            curriculumStore.updateCourse(existingCourse.id, {
              ...cData,
              name: cleanCourseName,
              department_id: deptId,
            });
            updated.courses += 1;
          } else {
            // create / create_only / skip must never duplicate an existing course.
            skipped.courses += 1;
          }
          courseId = existingCourse.id;
        } else {
          const newC = curriculumStore.createCourse({ ...cData, name: cleanCourseName, department_id: deptId });
          created.courses += 1;
          courseId = newC.id;
        }

        // Chapters
        const chaptersList = Array.isArray(entry?.chapters) ? entry.chapters : [];
        for (const chData of chaptersList) {
          if (!chData?.name) continue;
          const cleanChapName = cleanCurriculumName(chData.name);
          const chapterKey = curriculumMatchKey(chData.name);
          const explicitChapId = chData.id ? Number(chData.id) : (payload.chapter_id ? Number(payload.chapter_id) : undefined);
          const existingChap = explicitChapId
            ? chapters.find(ch => Number(ch.id) === explicitChapId)
            : chapters.find(
                (ch) => Number(ch.course_id) === Number(courseId) && curriculumMatchKey(ch.name) === chapterKey
              );

          let chapId: number;
          if (existingChap) {
            if (strategy === "update" || strategy === "update_existing") {
              curriculumStore.updateChapter(existingChap.id, { ...chData, name: cleanChapName });
              updated.chapters += 1;
            } else {
              skipped.chapters += 1;
            }
            chapId = existingChap.id;
          } else {
            const newCh = curriculumStore.createChapter({ ...chData, name: cleanChapName, course_id: courseId });
            created.chapters += 1;
            chapId = newCh.id;
          }

          // Topics
          const topicsList = Array.isArray(chData?.topics) ? chData.topics : [];
          for (const tpData of topicsList) {
            const tpRawName = tpData?.name || tpData?.topic_name;
            if (!tpRawName) continue;
            const cleanTpName = cleanCurriculumName(tpRawName);
            const topicKey = curriculumMatchKey(tpRawName);
            const explicitTopId = tpData.id ? Number(tpData.id) : (payload.topic_id ? Number(payload.topic_id) : undefined);
            const existingTop = explicitTopId
              ? topics.find(tp => Number(tp.id) === explicitTopId)
              : topics.find(
                  (tp) => Number(tp.chapter_id) === Number(chapId) && curriculumMatchKey(tp.topic_name) === topicKey
                );

            let topId: number;
            if (existingTop) {
              if (strategy === "update" || strategy === "update_existing") {
                curriculumStore.updateTopic(existingTop.id, { ...tpData, topic_name: cleanTpName });
                updated.topics += 1;
              } else {
                skipped.topics += 1;
              }
              topId = existingTop.id;
            } else {
              const newTp = curriculumStore.createTopic({ ...tpData, topic_name: cleanTpName, chapter_id: chapId });
              created.topics += 1;
              topId = newTp.id;
            }

            // Subtopics
            const subtopicsList = Array.isArray(tpData?.subtopics) ? tpData.subtopics : [];
            for (const subData of subtopicsList) {
              const subRawTitle = subData?.title || subData?.name;
              if (!subRawTitle) continue;
              const cleanSubTitle = cleanCurriculumName(subRawTitle);
              const subKey = curriculumMatchKey(subRawTitle);
              const existingSub = subtopics.find(
                (sub) => Number(sub.topic_id) === Number(topId) && curriculumMatchKey(sub.title) === subKey
              );

              if (existingSub) {
                if (strategy === "update" || strategy === "update_existing") {
                  curriculumStore.updateSubtopic(existingSub.id, { ...subData, title: cleanSubTitle });
                  updated.subtopics += 1;
                } else {
                  skipped.subtopics += 1;
                }
              } else {
                curriculumStore.createSubtopic({ ...subData, title: cleanSubTitle, topic_id: topId });
                created.subtopics += 1;
              }
            }
          }
        }
      }

      return {
        success: true,
        strategy,
        created,
        updated,
        skipped,
        totals: {
          courses: created.courses + updated.courses + skipped.courses,
          chapters: created.chapters + updated.chapters + skipped.chapters,
          topics: created.topics + updated.topics + skipped.topics,
          subtopics: created.subtopics + updated.subtopics + skipped.subtopics,
        },
      };
    } catch (e: any) {
      courses.length = 0;
      courses.push(...snapshotCourses);
      chapters.length = 0;
      chapters.push(...snapshotChapters);
      topics.length = 0;
      topics.push(...snapshotTopics);
      subtopics.length = 0;
      subtopics.push(...snapshotSubtopics);
      nextCourseId = snapshotNextCourseId;
      nextChapterId = snapshotNextChapterId;
      nextTopicId = snapshotNextTopicId;
      nextSubtopicId = snapshotNextSubtopicId;

      throw e;
    }
  },

  auditDatabase() {
    const issues: { level: string; id: number; name: string; issue_type: string; description: string; recommended_action: string }[] = [];
    const duplicates: { level: string; parent_id: number; name: string; duplicate_ids: number[]; reason: string; recommended_action: string }[] = [];

    for (const c of courses) {
      const chs = chapters.filter(ch => Number(ch.course_id) === Number(c.id));
      if (chs.length === 0) {
        issues.push({
          level: "course",
          id: c.id,
          name: c.name,
          issue_type: "missing_chapters",
          description: `Course "${c.name}" (${c.code}) has no chapters.`,
          recommended_action: "Add chapters to this course or populate via curriculum import.",
        });
      }

      const chapNamesMap = new Map<string, number[]>();
      chs.forEach(ch => {
        const cleaned = cleanCurriculumName(ch.name);
        if (cleaned !== ch.name && /^\s*(?:chapter|\d+)/i.test(ch.name)) {
          issues.push({
            level: "chapter",
            id: ch.id,
            name: ch.name,
            issue_type: "embedded_numbering",
            description: `Chapter "${ch.name}" contains embedded structural numbering.`,
            recommended_action: `Normalize name to "${cleaned}".`,
          });
        }
        if (!ch.name || ch.name.trim() === "") {
          issues.push({
            level: "chapter",
            id: ch.id,
            name: ch.name,
            issue_type: "empty_name",
            description: `Chapter ID ${ch.id} has an empty name.`,
            recommended_action: "Provide a valid chapter name.",
          });
        }

        const normChName = cleaned.toLowerCase();
        if (!chapNamesMap.has(normChName)) {
          chapNamesMap.set(normChName, [ch.id]);
        } else {
          chapNamesMap.get(normChName)!.push(ch.id);
        }

        const tps = topics.filter(tp => Number(tp.chapter_id) === Number(ch.id));
        if (tps.length === 0) {
          issues.push({
            level: "chapter",
            id: ch.id,
            name: ch.name,
            issue_type: "missing_topics",
            description: `Chapter "${ch.name}" has no topics.`,
            recommended_action: "Add topics to this chapter.",
          });
        }

        const topNamesMap = new Map<string, number[]>();
        tps.forEach(tp => {
          const topCleaned = cleanCurriculumName(tp.topic_name);
          if (topCleaned !== tp.topic_name && /^\s*(?:topic|\d+)/i.test(tp.topic_name)) {
            issues.push({
              level: "topic",
              id: tp.id,
              name: tp.topic_name,
              issue_type: "embedded_numbering",
              description: `Topic "${tp.topic_name}" contains embedded numbering.`,
              recommended_action: `Normalize topic name to "${topCleaned}".`,
            });
          }
          if (!tp.topic_name || tp.topic_name.trim() === "") {
            issues.push({
              level: "topic",
              id: tp.id,
              name: tp.topic_name,
              issue_type: "empty_name",
              description: `Topic ID ${tp.id} has an empty name.`,
              recommended_action: "Provide a valid topic name.",
            });
          }
          if (!tp.description || tp.description.trim() === "") {
            issues.push({
              level: "topic",
              id: tp.id,
              name: tp.topic_name,
              issue_type: "missing_description",
              description: `Topic "${tp.topic_name}" is missing a description.`,
              recommended_action: "Add a topic description.",
            });
          }

          const normTopName = topCleaned.toLowerCase();
          if (!topNamesMap.has(normTopName)) {
            topNamesMap.set(normTopName, [tp.id]);
          } else {
            topNamesMap.get(normTopName)!.push(tp.id);
          }

          const subs = subtopics.filter(sub => Number(sub.topic_id) === Number(tp.id));
          const subNamesMap = new Map<string, number[]>();
          subs.forEach(sub => {
            const subCleaned = cleanCurriculumName(sub.title);
            if (subCleaned !== sub.title && /^\s*(?:subtopic|\d+)/i.test(sub.title)) {
              issues.push({
                level: "subtopic",
                id: sub.id,
                name: sub.title,
                issue_type: "embedded_numbering",
                description: `Subtopic "${sub.title}" contains embedded numbering.`,
                recommended_action: `Normalize subtopic title to "${subCleaned}".`,
              });
            }
            if (!sub.title || sub.title.trim() === "") {
              issues.push({
                level: "subtopic",
                id: sub.id,
                name: sub.title,
                issue_type: "empty_name",
                description: `Subtopic ID ${sub.id} has an empty title.`,
                recommended_action: "Provide a valid subtopic title.",
              });
            }

            const normSubTitle = subCleaned.toLowerCase();
            if (!subNamesMap.has(normSubTitle)) {
              subNamesMap.set(normSubTitle, [sub.id]);
            } else {
              subNamesMap.get(normSubTitle)!.push(sub.id);
            }
          });

          subNamesMap.forEach((ids, name) => {
            if (ids.length > 1) {
              duplicates.push({
                level: "subtopic",
                parent_id: tp.id,
                name,
                duplicate_ids: ids,
                reason: "Multiple subtopics with the same normalized title exist under the same topic.",
                recommended_action: "Review subtopics and merge or rename if redundant.",
              });
            }
          });
        });

        topNamesMap.forEach((ids, name) => {
          if (ids.length > 1) {
            duplicates.push({
              level: "topic",
              parent_id: ch.id,
              name,
              duplicate_ids: ids,
              reason: "Multiple topics with the same normalized name exist within the same chapter.",
              recommended_action: "Review topics and merge or rename if redundant.",
            });
          }
        });
      });

      chapNamesMap.forEach((ids, name) => {
        if (ids.length > 1) {
          duplicates.push({
            level: "chapter",
            parent_id: c.id,
            name,
            duplicate_ids: ids,
            reason: "Multiple chapters with the same normalized name exist within the same course.",
            recommended_action: "Review chapters and merge or rename if redundant.",
          });
        }
      });
    }

    return {
      success: true,
      timestamp: new Date().toISOString(),
      summary: {
        total_courses: courses.length,
        total_chapters: chapters.length,
        total_topics: topics.length,
        total_subtopics: subtopics.length,
        total_issues: issues.length,
        total_duplicates: duplicates.length,
      },
      issues,
      duplicates,
      recommendations: "Run cleanup/normalization to automatically strip structural embedded numbering prefixes and review flagged duplicates before merging or deleting.",
    };
  },

  cleanupAndNormalize() {
    let normalizedChapters = 0;
    let normalizedTopics = 0;
    let normalizedSubtopics = 0;

    chapters.forEach(ch => {
      const cleaned = cleanCurriculumName(ch.name);
      if (cleaned !== ch.name) {
        ch.name = cleaned;
        normalizedChapters++;
      }
    });

    topics.forEach(tp => {
      const cleaned = cleanCurriculumName(tp.topic_name);
      if (cleaned !== tp.topic_name) {
        tp.topic_name = cleaned;
        normalizedTopics++;
      }
    });

    subtopics.forEach(sub => {
      const cleaned = cleanCurriculumName(sub.title);
      if (cleaned !== sub.title) {
        sub.title = cleaned;
        normalizedSubtopics++;
      }
    });

    return {
      success: true,
      normalized: {
        chapters: normalizedChapters,
        topics: normalizedTopics,
        subtopics: normalizedSubtopics,
      },
    };
  },

  // Export Department / Course / All
  exportDepartment(deptId: number) {
    const deptCourses = courses.filter(c => Number(c.department_id) === Number(deptId));
    const curriculumEntries = deptCourses.map(c => {
      const chs = chapters.filter(ch => Number(ch.course_id) === Number(c.id));
      return {
        course: {
          id: c.id,
          department_id: c.department_id,
          code: c.code,
          name: c.name,
          description: c.description,
          credit_hours: c.credit_hours,
          year_level: c.year_level,
          semester: c.semester,
          is_active: c.is_active,
        },
        chapters: chs.map(ch => {
          const tps = topics.filter(tp => Number(tp.chapter_id) === Number(ch.id));
          return {
            id: ch.id,
            course_id: ch.course_id,
            name: ch.name,
            order_index: ch.order_index,
            description: ch.description,
            topics: tps.map(tp => {
              const subs = subtopics.filter(sub => Number(sub.topic_id) === Number(tp.id));
              return {
                id: tp.id,
                chapter_id: tp.chapter_id,
                name: tp.topic_name,
                order_index: tp.order_index,
                description: tp.description,
                subtopics: subs.map(sub => ({
                  id: sub.id,
                  topic_id: sub.topic_id,
                  name: sub.title,
                  order_index: sub.order_index,
                  description: sub.content,
                })),
              };
            }),
          };
        }),
      };
    });

    let totalCourses = curriculumEntries.length;
    let totalChapters = 0;
    let totalTopics = 0;
    let totalSubtopics = 0;

    curriculumEntries.forEach(e => {
      e.chapters.forEach(ch => {
        totalChapters++;
        ch.topics.forEach(tp => {
          totalTopics++;
          totalSubtopics += tp.subtopics.length;
        });
      });
    });

    return {
      type: "ofijan_curriculum",
      schema_version: "1.0",
      scope: "department",
      department: {
        id: deptId,
        name: `Department #${deptId}`,
      },
      totals: {
        courses: totalCourses,
        chapters: totalChapters,
        topics: totalTopics,
        subtopics: totalSubtopics,
      },
      curriculum: curriculumEntries,
    };
  },

  exportCourse(courseId: number) {
    const course = courses.find(c => Number(c.id) === Number(courseId));
    if (!course) return null;

    const entry = curriculumStore
      .exportDepartment(Number(course.department_id))
      .curriculum.find(e => Number(e.course.id) === Number(courseId));

    if (!entry) return null;

    let totalChapters = 0;
    let totalTopics = 0;
    let totalSubtopics = 0;
    entry.chapters.forEach(ch => {
      totalChapters++;
      ch.topics.forEach(tp => {
        totalTopics++;
        totalSubtopics += tp.subtopics.length;
      });
    });

    return {
      type: "ofijan_curriculum",
      schema_version: "1.0",
      scope: "course",
      course: {
        id: course.id,
        department_id: course.department_id,
        code: course.code,
        name: course.name,
      },
      totals: {
        courses: 1,
        chapters: totalChapters,
        topics: totalTopics,
        subtopics: totalSubtopics,
      },
      curriculum: [entry],
    };
  },

  exportAll() {
    const allDeptIds = Array.from(new Set(courses.map(c => c.department_id)));
    const allEntries = allDeptIds.flatMap(deptId => curriculumStore.exportDepartment(deptId).curriculum);
    return {
      type: "ofijan_curriculum",
      schema_version: "1.0",
      scope: "all",
      totals: {
        courses: courses.length,
        chapters: chapters.length,
        topics: topics.length,
        subtopics: subtopics.length,
      },
      curriculum: allEntries,
    };
  }
};

/**
 * Every mutation schedules a debounced write of the whole store, so an import
 * survives a page reload, a dev-server restart or a hot reload.
 */
function withPersistence<T extends object>(core: T): T {
  return new Proxy(core, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if (typeof value !== "function") return value;
      return (...args: unknown[]) => {
        const result = (value as (...a: unknown[]) => unknown).apply(target, args);
        if (MUTATING_METHODS.has(String(prop))) schedulePersist();
        return result;
      };
    },
  });
}

export const curriculumStore = withPersistence(curriculumStoreCore);
