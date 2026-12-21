import { NextRequest, NextResponse } from "next/server";
import { adminTokenStore } from "@/lib/admin-token-store";
import { curriculumStore } from "./curriculum-store";
import { curriculumBackendUrl } from "./curriculum-source";

export type CurriculumImportStrategy = "create" | "create_only" | "skip" | "update" | "update_existing" | "preview" | "preview_only" | "replace";

export interface CurriculumCounts {
  courses: number;
  chapters: number;
  topics: number;
  subtopics: number;
}

function resolveAuthHeader(request: NextRequest, authHeader?: string | null): string {
  if (authHeader && authHeader.trim().length > 10) return authHeader;
  const headerFromReq = request.headers.get("authorization") || request.headers.get("Authorization");
  if (headerFromReq && headerFromReq.trim().length > 10) return headerFromReq;
  return adminTokenStore.getAuthHeader();
}

/**
 * Export department, course, or all curriculum.
 */
export async function handleCurriculumExport(
  request: NextRequest,
  backendUrl: string,
  rawAuthHeader: string | null
): Promise<NextResponse> {
  const pathname = request.nextUrl.pathname;
  const searchParams = request.nextUrl.searchParams;

  const deptMatch = pathname.match(/\/curriculum\/export\/department\/([^/?]+)/i) || pathname.match(/\/admin\/curriculum\/export\/department\/([^/?]+)/i);
  const genericIdMatch = pathname.match(/\/curriculum\/export\/(\d+)/i) || pathname.match(/\/admin\/curriculum\/export\/(\d+)/i);

  const queryDeptId = searchParams.get("department_id") || searchParams.get("dept_id");
  const departmentId = deptMatch ? deptMatch[1] : queryDeptId;

  if (departmentId) {
    const deptIdNum = Number(departmentId);
    const exported = curriculumStore.exportDepartment(deptIdNum);
    return NextResponse.json(exported, { status: 200 });
  }

  if (genericIdMatch) {
    const courseExport = curriculumStore.exportCourse(Number(genericIdMatch[1]));
    if (!courseExport) {
      return NextResponse.json({ success: false, error: "Course not found" }, { status: 404 });
    }
    return NextResponse.json(courseExport, { status: 200 });
  }

  const allExport = curriculumStore.exportAll();
  return NextResponse.json(allExport, { status: 200 });
}

/**
 * Validates a curriculum import document against schema and checks for duplicates.
 */
export async function handleCurriculumValidate(
  request: NextRequest,
  backendUrl: string,
  rawAuthHeader: string | null
): Promise<NextResponse> {
  let payload: any;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      {
        valid: false,
        schema_version: null,
        totals: { courses: 0, chapters: 0, topics: 0, subtopics: 0 },
        errors: [{ path: "$", message: "Invalid JSON format" }],
        warnings: [],
        duplicates: [],
      },
      { status: 400 }
    );
  }

  const searchParams = request.nextUrl.searchParams;
  const deptParam = searchParams.get("department_id") || searchParams.get("departmentId") || payload?.department?.id;
  const deptIdNum = deptParam ? Number(deptParam) : undefined;

  const validationReport = curriculumStore.validateImport(payload, deptIdNum);
  return NextResponse.json(validationReport, { status: 200 });
}

/**
 * Imports curriculum JSON document into the database according to chosen strategy.
 */
export async function handleCurriculumImport(
  request: NextRequest,
  backendUrl: string,
  rawAuthHeader: string | null
): Promise<NextResponse> {
  const searchParams = request.nextUrl.searchParams;
  const strategy = (searchParams.get("strategy") || "create_only") as CurriculumImportStrategy;
  
  const deptMatch = request.nextUrl.pathname.match(/\/curriculum\/import\/department\/([^/?]+)/i);
  const targetDeptId = deptMatch ? Number(deptMatch[1]) : (searchParams.get("department_id") ? Number(searchParams.get("department_id")) : undefined);

  let payload: any;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON body" }, { status: 400 });
  }

  try {
    const result = curriculumStore.importCurriculum(payload, strategy, targetDeptId);
    return NextResponse.json(result, { status: 200 });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e?.message || "Import failed" }, { status: 500 });
  }
}

/**
 * Returns curriculum database audit and duplicate report.
 */
export async function handleCurriculumAudit(
  request: NextRequest,
  backendUrl: string,
  rawAuthHeader: string | null
): Promise<NextResponse> {
  const report = curriculumStore.auditDatabase();
  return NextResponse.json(report, { status: 200 });
}

/**
 * Comprehensive Curriculum API handler for CRUD (courses, chapters, topics, subtopics).
 */
export async function handleCurriculumApi(request: NextRequest): Promise<NextResponse> {
  const pathname = request.nextUrl.pathname;
  const method = request.method;
  const searchParams = request.nextUrl.searchParams;

  const path = pathname.replace(/^\/api\/v1/, '').replace(/^\/api/, '');

  try {
    // Courses endpoints
    if (path === '/curriculum/courses' || path === '/courses') {
      if (method === 'GET') {
        const department_id = searchParams.get('department_id') ? Number(searchParams.get('department_id')) : undefined;
        const search = searchParams.get('search') || undefined;
        const year_level = searchParams.get('year_level') ? Number(searchParams.get('year_level')) : undefined;
        const semester = searchParams.get('semester') ? Number(searchParams.get('semester')) : undefined;
        const is_active = searchParams.has('is_active') ? searchParams.get('is_active') === 'true' : undefined;
        const page = searchParams.get('page') ? Number(searchParams.get('page')) : 1;
        const per_page = searchParams.get('per_page') ? Number(searchParams.get('per_page')) : 20;

        const result = curriculumStore.getCourses({ department_id, search, year_level, semester, is_active, page, per_page });
        return NextResponse.json({ success: true, ...result });
      }
      if (method === 'POST') {
        const body = await request.json();
        const created = curriculumStore.createCourse(body);
        return NextResponse.json({ success: true, data: created, course: created }, { status: 201 });
      }
    }

    // Department courses
    const deptCoursesMatch = path.match(/\/curriculum\/department\/([^/?]+)\/courses/i) || path.match(/\/courses\/department\/([^/?]+)/i);
    if (deptCoursesMatch && method === 'GET') {
      const deptId = Number(deptCoursesMatch[1]);
      const result = curriculumStore.getCourses({ department_id: deptId, per_page: 500 });
      return NextResponse.json({ success: true, ...result, data: result.data });
    }

    // Course by ID
    const courseMatch = path.match(/\/curriculum\/courses\/(\d+)/i) || path.match(/\/courses\/(\d+)/i);
    if (courseMatch) {
      const id = Number(courseMatch[1]);
      if (method === 'GET') {
        const course = curriculumStore.getCourseById(id);
        if (!course) return NextResponse.json({ success: false, error: "Course not found" }, { status: 404 });
        return NextResponse.json({ success: true, data: course, course });
      }
      if (method === 'PUT' || method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const updated = curriculumStore.updateCourse(id, body);
        if (!updated) return NextResponse.json({ success: false, error: "Course not found" }, { status: 404 });
        return NextResponse.json({ success: true, data: updated, course: updated });
      }
      if (method === 'DELETE') {
        const success = curriculumStore.deleteCourse(id);
        if (!success) return NextResponse.json({ success: false, error: "Course not found" }, { status: 404 });
        return NextResponse.json({ success: true });
      }
    }

    // Chapters
    if (path === '/curriculum/chapters' || path === '/chapters') {
      if (method === 'GET') {
        const course_id = searchParams.get('course_id') ? Number(searchParams.get('course_id')) : undefined;
        const list = curriculumStore.getChapters(course_id);
        return NextResponse.json({ success: true, data: list, chapters: list });
      }
      if (method === 'POST') {
        const body = await request.json();
        const created = curriculumStore.createChapter(body);
        return NextResponse.json({ success: true, data: created, chapter: created }, { status: 201 });
      }
    }

    const courseChaptersMatch = path.match(/\/curriculum\/chapters\/course\/(\d+)/i) || path.match(/\/courses\/(\d+)\/chapters/i);
    if (courseChaptersMatch && method === 'GET') {
      const courseId = Number(courseChaptersMatch[1]);
      const list = curriculumStore.getChapters(courseId);
      return NextResponse.json({ success: true, data: list, chapters: list });
    }

    const chapterMatch = path.match(/\/curriculum\/chapters\/(\d+)/i) || path.match(/\/chapters\/(\d+)/i);
    if (chapterMatch) {
      const id = Number(chapterMatch[1]);
      if (method === 'GET') {
        const ch = curriculumStore.getChapterById(id);
        if (!ch) return NextResponse.json({ success: false, error: "Chapter not found" }, { status: 404 });
        return NextResponse.json({ success: true, data: ch, chapter: ch });
      }
      if (method === 'PUT' || method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const updated = curriculumStore.updateChapter(id, body);
        if (!updated) return NextResponse.json({ success: false, error: "Chapter not found" }, { status: 404 });
        return NextResponse.json({ success: true, data: updated, chapter: updated });
      }
      if (method === 'DELETE') {
        const success = curriculumStore.deleteChapter(id);
        if (!success) return NextResponse.json({ success: false, error: "Chapter not found" }, { status: 404 });
        return NextResponse.json({ success: true });
      }
    }

    // Topics
    if (path === '/curriculum/topics' || path === '/topics') {
      if (method === 'GET') {
        const chapter_id = searchParams.get('chapter_id') ? Number(searchParams.get('chapter_id')) : undefined;
        const list = curriculumStore.getTopics(chapter_id);
        return NextResponse.json({ success: true, data: list, topics: list });
      }
      if (method === 'POST') {
        const body = await request.json();
        const created = curriculumStore.createTopic(body);
        return NextResponse.json({ success: true, data: created, topic: created }, { status: 201 });
      }
    }

    const chapterTopicsMatch = 
      path.match(/\/curriculum\/topics\/chapter\/([^/?]+)/i) || 
      path.match(/\/topics\/chapter\/([^/?]+)/i) ||
      path.match(/\/curriculum\/chapters\/([^/?]+)\/topics/i) || 
      path.match(/\/chapters\/([^/?]+)\/topics/i);
    if (chapterTopicsMatch && method === 'GET') {
      const rawId = chapterTopicsMatch[1];
      const chapterId = Number(rawId.includes(':') ? rawId.split(':').pop() : rawId);
      const list = curriculumStore.getTopics(chapterId);
      return NextResponse.json({ success: true, data: list, topics: list });
    }

    const topicMatch = path.match(/\/curriculum\/topics\/(\d+)/i) || path.match(/\/topics\/(\d+)/i);
    if (topicMatch) {
      const id = Number(topicMatch[1]);
      if (method === 'GET') {
        const tp = curriculumStore.getTopicById(id);
        if (!tp) return NextResponse.json({ success: false, error: "Topic not found" }, { status: 404 });
        return NextResponse.json({ success: true, data: tp, topic: tp });
      }
      if (method === 'PUT' || method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const updated = curriculumStore.updateTopic(id, body);
        if (!updated) return NextResponse.json({ success: false, error: "Topic not found" }, { status: 404 });
        return NextResponse.json({ success: true, data: updated, topic: updated });
      }
      if (method === 'DELETE') {
        const success = curriculumStore.deleteTopic(id);
        if (!success) return NextResponse.json({ success: false, error: "Topic not found" }, { status: 404 });
        return NextResponse.json({ success: true });
      }
    }

    // Subtopics
    if (path === '/curriculum/subtopics' || path === '/subtopics') {
      if (method === 'GET') {
        const topic_id = searchParams.get('topic_id') ? Number(searchParams.get('topic_id')) : undefined;
        const list = curriculumStore.getSubtopics(topic_id);
        return NextResponse.json({ success: true, data: list, subtopics: list });
      }
      if (method === 'POST') {
        const body = await request.json();
        const created = curriculumStore.createSubtopic(body);
        return NextResponse.json({ success: true, data: created, subtopic: created }, { status: 201 });
      }
    }

    const topicSubtopicsMatch = path.match(/\/curriculum\/topics\/(\d+)\/subtopics/i) || path.match(/\/subtopics\/topic\/(\d+)/i) || path.match(/\/topics\/(\d+)\/subtopics/i);
    if (topicSubtopicsMatch && method === 'GET') {
      const topicId = Number(topicSubtopicsMatch[1]);
      const list = curriculumStore.getSubtopics(topicId);
      return NextResponse.json({ success: true, data: list, subtopics: list });
    }

    const subtopicMatch = path.match(/\/curriculum\/subtopics\/(\d+)/i) || path.match(/\/subtopics\/(\d+)/i);
    if (subtopicMatch) {
      const id = Number(subtopicMatch[1]);
      if (method === 'GET') {
        const sub = curriculumStore.getSubtopicById(id);
        if (!sub) return NextResponse.json({ success: false, error: "Subtopic not found" }, { status: 404 });
        return NextResponse.json({ success: true, data: sub, subtopic: sub });
      }
      if (method === 'PUT' || method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const updated = curriculumStore.updateSubtopic(id, body);
        if (!updated) return NextResponse.json({ success: false, error: "Subtopic not found" }, { status: 404 });
        return NextResponse.json({ success: true, data: updated, subtopic: updated });
      }
      if (method === 'DELETE') {
        const success = curriculumStore.deleteSubtopic(id);
        if (!success) return NextResponse.json({ success: false, error: "Subtopic not found" }, { status: 404 });
        return NextResponse.json({ success: true });
      }
    }

  } catch (e: any) {
    return NextResponse.json({ success: false, error: e?.message || "Curriculum API error" }, { status: 500 });
  }

  return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
}

function handleLocalCurriculumFallback(request: NextRequest, normalizedPath: string): Promise<NextResponse> | NextResponse {
  if (normalizedPath.includes("/audit")) {
    return handleCurriculumAudit(request, "", null);
  }
  if (normalizedPath.includes("/export")) {
    return handleCurriculumExport(request, "", null);
  }
  if (normalizedPath.includes("/import/validate")) {
    return handleCurriculumValidate(request, "", null);
  }
  if (normalizedPath.includes("/import")) {
    return handleCurriculumImport(request, "", null);
  }
  return handleCurriculumApi(request);
}

/**
 * Sends a curriculum request to Laravel (/api/curriculum/*) and passes the
 * answer back unchanged. Used whenever CURRICULUM_SOURCE is not "store", so
 * the CMS edits the real curriculum tables instead of an in-memory copy.
 * Laravel enforces sign-in and roles on writes, imports and exports.
 */
export async function forwardCurriculumToBackend(
  request: NextRequest,
  backendUrl: string,
  rawAuthHeader: string | null,
  normalizedPath: string
): Promise<NextResponse> {
  const url = curriculumBackendUrl(backendUrl, normalizedPath, request.nextUrl.search);
  if (!url) {
    return handleLocalCurriculumFallback(request, normalizedPath);
  }

  const method = request.method.toUpperCase();
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-Requested-With": "XMLHttpRequest",
  };
  // Only the caller's own token goes to Laravel. Never fall back to a cached
  // admin token here: that would let a signed-out caller act as an admin.
  const authHeader = rawAuthHeader || request.headers.get("authorization");
  if (authHeader && authHeader.trim()) headers.Authorization = authHeader;

  let bodyText: string | undefined;
  if (method !== "GET" && method !== "HEAD") {
    bodyText = await request.text();
    if (bodyText) headers["Content-Type"] = request.headers.get("content-type") || "application/json";
  }

  const clonedRequest = new NextRequest(request.url, {
    method: request.method,
    headers: request.headers,
    body: bodyText,
  });

  // Writes (imports, validation, create/update/delete) must never be answered
  // by the in-memory store. Before this, a Laravel error or a slow answer on a
  // department import was hidden: the store "imported" the file in memory,
  // the CMS showed success, and nothing reached the database. Writes now get
  // Laravel's own answer, or a clear error when Laravel can't be reached.
  const isWrite = method !== "GET" && method !== "HEAD";
  const isImport = normalizedPath.includes("/import");

  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: bodyText || undefined,
      cache: "no-store",
      // Department imports can be large; give them time.
      signal: AbortSignal.timeout(isWrite ? (isImport ? 290_000 : 120_000) : 30_000),
    });
  } catch (e: any) {
    if (isWrite) {
      const timedOut = e?.name === "TimeoutError" || e?.name === "AbortError";
      const message = timedOut
        ? isImport
          ? "The curriculum server took too long to answer. The import may still finish there: reload this page in a minute and check the department before importing again."
          : "The curriculum server took too long to answer. Reload the page to check whether the change was saved."
        : "The curriculum server could not be reached, so nothing was saved. Try again in a moment.";
      return curriculumWriteError(timedOut ? 504 : 502, message);
    }
    // Reads only: backend unreachable — fall back to local curriculum store
    return handleLocalCurriculumFallback(clonedRequest, normalizedPath);
  }

  if (!isWrite && (res.status === 404 || res.status >= 500)) {
    // Reads only: backend doesn't have this endpoint yet or threw a server error — fall back to local curriculum store
    return handleLocalCurriculumFallback(clonedRequest, normalizedPath);
  }

  if (res.status === 204) return new NextResponse(null, { status: 204 });

  const text = await res.text();
  if (!text) {
    if (isWrite && !res.ok) {
      return curriculumWriteError(res.status, `The curriculum server answered with an error (HTTP ${res.status}) and no details.`);
    }
    return new NextResponse(null, { status: res.status });
  }
  try {
    return NextResponse.json(JSON.parse(text), { status: res.status });
  } catch {
    if (isWrite) {
      // An HTML error page (PHP fatal error, time limit, firewall) instead of JSON.
      return curriculumWriteError(
        res.ok ? 502 : res.status,
        `The curriculum server answered with an error page (HTTP ${res.status}) instead of a result. Check the backend log for details.`
      );
    }
    return handleLocalCurriculumFallback(clonedRequest, normalizedPath);
  }
}

function curriculumWriteError(status: number, message: string): NextResponse {
  return NextResponse.json(
    {
      success: false,
      valid: false,
      message,
      totals: { courses: 0, chapters: 0, topics: 0, subtopics: 0 },
      errors: [{ path: "$", message }],
      warnings: [],
      duplicates: [],
    },
    { status }
  );
}
