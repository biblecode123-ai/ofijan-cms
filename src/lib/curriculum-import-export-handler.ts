import { NextRequest, NextResponse } from "next/server";
import { adminTokenStore } from "@/lib/admin-token-store";

export type CurriculumImportStrategy = "create" | "create_only" | "skip" | "update" | "update_existing" | "preview" | "preview_only";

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

function getBaseApi(backendUrl: string): string {
  return (backendUrl || "https://2019api.ofijan.com").replace(/\/api\/?$/, "");
}

/**
 * Normalizes an API response that may be wrapped in { success, data } or bare array.
 */
function extractDataList(json: any): any[] {
  if (!json) return [];
  if (Array.isArray(json)) return json;
  if (Array.isArray(json.data)) return json.data;
  if (Array.isArray(json.data?.data)) return json.data.data;
  return [];
}

/**
 * Counts curriculum entities in a document.
 */
function countCurriculumDoc(doc: any): CurriculumCounts {
  const counts: CurriculumCounts = { courses: 0, chapters: 0, topics: 0, subtopics: 0 };
  const entries = Array.isArray(doc?.curriculum) ? doc.curriculum : [];
  for (const entry of entries) {
    if (entry?.course) counts.courses += 1;
    for (const chap of Array.isArray(entry?.chapters) ? entry.chapters : []) {
      counts.chapters += 1;
      for (const top of Array.isArray(chap?.topics) ? chap.topics : []) {
        counts.topics += 1;
        counts.subtopics += Array.isArray(top?.subtopics) ? top.subtopics.length : 0;
      }
    }
  }
  return counts;
}

/**
 * Export department, course, or all curriculum.
 */
export async function handleCurriculumExport(
  request: NextRequest,
  backendUrl: string,
  rawAuthHeader: string | null
): Promise<NextResponse> {
  const authHeader = resolveAuthHeader(request, rawAuthHeader);
  const baseApi = getBaseApi(backendUrl);
  const headers: HeadersInit = {
    Accept: "application/json",
    ...(authHeader ? { Authorization: authHeader } : {}),
  };

  const pathname = request.nextUrl.pathname;
  const searchParams = request.nextUrl.searchParams;

  // Detect what to export: department, course, or all
  const deptMatch = pathname.match(/\/curriculum\/export\/department\/([^/?]+)/i);
  const courseMatch = pathname.match(/\/curriculum\/export\/course\/([^/?]+)/i);
  const genericIdMatch = pathname.match(/\/curriculum\/export\/(\d+)/i);

  const queryDeptId = searchParams.get("department_id") || searchParams.get("dept_id");
  const queryCourseId = searchParams.get("course_id");

  const departmentId = deptMatch ? deptMatch[1] : queryDeptId;
  const courseId = courseMatch ? courseMatch[1] : (genericIdMatch ? genericIdMatch[1] : queryCourseId);

  try {
    if (departmentId) {
      // ── Department Export ──
      const deptIdNum = Number(departmentId);

      // 1. Fetch department details
      let departmentInfo: any = { id: deptIdNum, name: `Department #${deptIdNum}` };
      try {
        const deptRes = await fetch(`${baseApi}/api/v1/departments/${deptIdNum}`, { headers });
        if (deptRes.ok) {
          const deptJson = await deptRes.json();
          departmentInfo = deptJson?.data || deptJson || departmentInfo;
        }
      } catch (err: any) {
        console.warn(`[Curriculum Export] Failed to fetch department ${deptIdNum}:`, err.message);
      }

      // 2. Fetch courses for department
      let rawCourses: any[] = [];
      try {
        const cRes = await fetch(`${baseApi}/api/v1/courses/department/${deptIdNum}`, { headers });
        if (cRes.ok) {
          const cJson = await cRes.json();
          rawCourses = extractDataList(cJson);
        } else {
          // Fallback to query
          const cRes2 = await fetch(`${baseApi}/api/v1/courses?department_id=${deptIdNum}&per_page=100`, { headers });
          if (cRes2.ok) {
            const cJson2 = await cRes2.json();
            rawCourses = extractDataList(cJson2);
          }
        }
      } catch (err: any) {
        console.warn(`[Curriculum Export] Error fetching courses for dept ${deptIdNum}:`, err.message);
      }

      // 3. For each course, fetch chapters, topics, subtopics concurrently
      const curriculumEntries = await Promise.all(
        rawCourses.map(async (c: any) => {
          let chapters: any[] = [];
          try {
            const chRes = await fetch(`${baseApi}/api/v1/chapters/course/${c.id}`, { headers });
            if (chRes.ok) {
              const chJson = await chRes.json();
              chapters = extractDataList(chJson);
            } else {
              const chRes2 = await fetch(`${baseApi}/api/v1/chapters?course_id=${c.id}&per_page=100`, { headers });
              if (chRes2.ok) {
                const chJson2 = await chRes2.json();
                chapters = extractDataList(chJson2);
              }
            }
          } catch {
            chapters = [];
          }

          const processedChapters = await Promise.all(
            chapters.map(async (ch: any) => {
              let topics: any[] = [];
              try {
                const tpRes = await fetch(`${baseApi}/api/v1/topics?chapter_id=${ch.id}&per_page=100`, { headers });
                if (tpRes.ok) {
                  const tpJson = await tpRes.json();
                  topics = extractDataList(tpJson);
                }
              } catch {
                topics = [];
              }

              const processedTopics = await Promise.all(
                topics.map(async (tp: any) => {
                  let subtopics: any[] = [];
                  try {
                    const subRes = await fetch(`${baseApi}/api/v1/subtopics/topic/${tp.id}`, { headers });
                    if (subRes.ok) {
                      const subJson = await subRes.json();
                      subtopics = extractDataList(subJson);
                    }
                  } catch {
                    subtopics = [];
                  }

                  return {
                    id: tp.id,
                    name: tp.topic_name || tp.name || `Topic #${tp.id}`,
                    order_index: tp.order_index ?? 1,
                    description: tp.description || "",
                    subtopics: subtopics.map((sub: any) => ({
                      id: sub.id,
                      name: sub.title || sub.name || `Subtopic #${sub.id}`,
                      order_index: sub.order_index ?? 1,
                      description: sub.content || sub.description || "",
                    })),
                  };
                })
              );

              return {
                id: ch.id,
                name: ch.name || ch.title || `Chapter #${ch.id}`,
                order_index: ch.order_index ?? ch.sort_order ?? 1,
                description: ch.description || "",
                topics: processedTopics,
              };
            })
          );

          return {
            course: {
              id: c.id,
              code: c.code || "",
              name: c.name || `Course #${c.id}`,
              description: c.description || "",
              credit_hours: c.credit_hours ?? null,
              year_level: c.year_level ?? null,
              semester: c.semester ?? null,
              is_active: c.is_active !== false,
            },
            chapters: processedChapters,
          };
        })
      );

      const totals = countCurriculumDoc({ curriculum: curriculumEntries });

      return NextResponse.json({
        type: "ofijan_curriculum",
        schema_version: "1.0",
        exported_at: new Date().toISOString(),
        scope: "department",
        department: {
          id: departmentInfo.id,
          name: departmentInfo.name,
          code: departmentInfo.abbreviation || departmentInfo.code || "",
          description: departmentInfo.description || "",
        },
        totals,
        curriculum: curriculumEntries,
      });
    }

    if (courseId) {
      // ── Single Course Export ──
      const cIdNum = Number(courseId);
      let courseInfo: any = { id: cIdNum, name: `Course #${cIdNum}` };
      try {
        const cRes = await fetch(`${baseApi}/api/v1/courses/${cIdNum}`, { headers });
        if (cRes.ok) {
          const cJson = await cRes.json();
          courseInfo = cJson?.data || cJson || courseInfo;
        }
      } catch (err: any) {
        console.warn(`[Curriculum Export] Error fetching course ${cIdNum}:`, err.message);
      }

      let chapters: any[] = [];
      try {
        const chRes = await fetch(`${baseApi}/api/v1/chapters/course/${cIdNum}`, { headers });
        if (chRes.ok) {
          const chJson = await chRes.json();
          chapters = extractDataList(chJson);
        }
      } catch {
        chapters = [];
      }

      const processedChapters = await Promise.all(
        chapters.map(async (ch: any) => {
          let topics: any[] = [];
          try {
            const tpRes = await fetch(`${baseApi}/api/v1/topics?chapter_id=${ch.id}&per_page=100`, { headers });
            if (tpRes.ok) {
              const tpJson = await tpRes.json();
              topics = extractDataList(tpJson);
            }
          } catch {
            topics = [];
          }

          const processedTopics = await Promise.all(
            topics.map(async (tp: any) => {
              let subtopics: any[] = [];
              try {
                const subRes = await fetch(`${baseApi}/api/v1/subtopics/topic/${tp.id}`, { headers });
                if (subRes.ok) {
                  const subJson = await subRes.json();
                  subtopics = extractDataList(subJson);
                }
              } catch {
                subtopics = [];
              }

              return {
                id: tp.id,
                name: tp.topic_name || tp.name || `Topic #${tp.id}`,
                order_index: tp.order_index ?? 1,
                description: tp.description || "",
                subtopics: subtopics.map((sub: any) => ({
                  id: sub.id,
                  name: sub.title || sub.name || `Subtopic #${sub.id}`,
                  order_index: sub.order_index ?? 1,
                  description: sub.content || sub.description || "",
                })),
              };
            })
          );

          return {
            id: ch.id,
            name: ch.name || ch.title || `Chapter #${ch.id}`,
            order_index: ch.order_index ?? ch.sort_order ?? 1,
            description: ch.description || "",
            topics: processedTopics,
          };
        })
      );

      const curriculumEntries = [
        {
          course: {
            id: courseInfo.id,
            code: courseInfo.code || "",
            name: courseInfo.name || `Course #${courseInfo.id}`,
            description: courseInfo.description || "",
            credit_hours: courseInfo.credit_hours ?? null,
            year_level: courseInfo.year_level ?? null,
            semester: courseInfo.semester ?? null,
            is_active: courseInfo.is_active !== false,
          },
          chapters: processedChapters,
        },
      ];

      const totals = countCurriculumDoc({ curriculum: curriculumEntries });

      return NextResponse.json({
        type: "ofijan_curriculum",
        schema_version: "1.0",
        exported_at: new Date().toISOString(),
        scope: "course",
        totals,
        curriculum: curriculumEntries,
      });
    }

    // ── All Curriculum Export ──
    let allCourses: any[] = [];
    try {
      const cRes = await fetch(`${baseApi}/api/v1/courses?per_page=500`, { headers });
      if (cRes.ok) {
        const cJson = await cRes.json();
        allCourses = extractDataList(cJson);
      }
    } catch (err: any) {
      console.warn("[Curriculum Export] Error fetching all courses:", err.message);
    }

    const curriculumEntries = await Promise.all(
      allCourses.map(async (c: any) => {
        let chapters: any[] = [];
        try {
          const chRes = await fetch(`${baseApi}/api/v1/chapters/course/${c.id}`, { headers });
          if (chRes.ok) {
            const chJson = await chRes.json();
            chapters = extractDataList(chJson);
          }
        } catch {
          chapters = [];
        }

        const processedChapters = await Promise.all(
          chapters.map(async (ch: any) => {
            let topics: any[] = [];
            try {
              const tpRes = await fetch(`${baseApi}/api/v1/topics?chapter_id=${ch.id}&per_page=100`, { headers });
              if (tpRes.ok) {
                const tpJson = await tpRes.json();
                topics = extractDataList(tpJson);
              }
            } catch {
              topics = [];
            }

            return {
              id: ch.id,
              name: ch.name || ch.title || `Chapter #${ch.id}`,
              order_index: ch.order_index ?? ch.sort_order ?? 1,
              description: ch.description || "",
              topics: topics.map((tp: any) => ({
                id: tp.id,
                name: tp.topic_name || tp.name || `Topic #${tp.id}`,
                order_index: tp.order_index ?? 1,
                description: tp.description || "",
                subtopics: [],
              })),
            };
          })
        );

        return {
          course: {
            id: c.id,
            code: c.code || "",
            name: c.name || `Course #${c.id}`,
            description: c.description || "",
            credit_hours: c.credit_hours ?? null,
            year_level: c.year_level ?? null,
            semester: c.semester ?? null,
            is_active: c.is_active !== false,
          },
          chapters: processedChapters,
        };
      })
    );

    const totals = countCurriculumDoc({ curriculum: curriculumEntries });

    return NextResponse.json({
      type: "ofijan_curriculum",
      schema_version: "1.0",
      exported_at: new Date().toISOString(),
      scope: "all",
      totals,
      curriculum: curriculumEntries,
    });
  } catch (error: any) {
    console.error("[Curriculum Export] Export failed:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Export failed" },
      { status: 500 }
    );
  }
}

/**
 * Validates a curriculum import document against schema and checks for duplicates.
 */
export async function handleCurriculumValidate(
  request: NextRequest,
  backendUrl: string,
  rawAuthHeader: string | null
): Promise<NextResponse> {
  const authHeader = resolveAuthHeader(request, rawAuthHeader);
  const baseApi = getBaseApi(backendUrl);
  const headers: HeadersInit = {
    "Content-Type": "application/json",
    Accept: "application/json",
    ...(authHeader ? { Authorization: authHeader } : {}),
  };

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
  const deptParam = searchParams.get("department_id") || searchParams.get("departmentId");
  const queryStr = deptParam ? `?department_id=${encodeURIComponent(deptParam)}` : "";

  // 1. Try forwarding directly to Laravel backend
  try {
    const backendRes = await fetch(`${baseApi}/api/v1/curriculum/import/validate${queryStr}`, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    if (backendRes.ok || backendRes.status === 422) {
      const data = await backendRes.json();
      return NextResponse.json(data, { status: backendRes.status });
    }
  } catch (err: any) {
    console.warn("[Curriculum Validate] Backend validate proxy failed, falling back to local:", err.message);
  }

  const errors: { path: string; message: string }[] = [];
  const warnings: { path: string; message: string }[] = [];
  const duplicates: { path: string; level: string; name: string; existing_id: number; match: string }[] = [];

  if (!payload || typeof payload !== "object") {
    errors.push({ path: "root", message: "Payload must be a valid JSON object" });
  }

  const curriculum = payload?.curriculum;
  if (!Array.isArray(curriculum)) {
    errors.push({ path: "curriculum", message: "Curriculum must be an array of course entries" });
  }

  const totals: CurriculumCounts = { courses: 0, chapters: 0, topics: 0, subtopics: 0 };

  if (Array.isArray(curriculum)) {
    curriculum.forEach((entry: any, cIdx: number) => {
      const cPath = `curriculum[${cIdx}]`;
      if (!entry.course || !entry.course.name) {
        errors.push({ path: `${cPath}.course.name`, message: "Course name is required" });
      } else {
        totals.courses += 1;
      }

      const chapters = entry.chapters;
      if (chapters && Array.isArray(chapters)) {
        chapters.forEach((chap: any, chIdx: number) => {
          const chPath = `${cPath}.chapters[${chIdx}]`;
          if (!chap.name) {
            errors.push({ path: `${chPath}.name`, message: "Chapter name is required" });
          } else {
            totals.chapters += 1;
          }

          const topics = chap.topics;
          if (topics && Array.isArray(topics)) {
            topics.forEach((tp: any, tpIdx: number) => {
              const tpPath = `${chPath}.topics[${tpIdx}]`;
              if (!tp.name) {
                errors.push({ path: `${tpPath}.name`, message: "Topic name is required" });
              } else {
                totals.topics += 1;
              }

              const subtopics = tp.subtopics;
              if (subtopics && Array.isArray(subtopics)) {
                subtopics.forEach((sub: any, subIdx: number) => {
                  const subPath = `${tpPath}.subtopics[${subIdx}]`;
                  if (!sub.name) {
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
  }

  // Duplicate checks against backend courses
  try {
    const cRes = await fetch(`${baseApi}/api/v1/courses?per_page=500`, { headers });
    if (cRes.ok) {
      const cJson = await cRes.json();
      const existingCourses = extractDataList(cJson);

      if (Array.isArray(curriculum)) {
        curriculum.forEach((entry: any, idx: number) => {
          const c = entry.course;
          if (!c) return;
          const matchByCode = c.code ? existingCourses.find((ec: any) => ec.code && ec.code.toLowerCase() === c.code.toLowerCase()) : null;
          const matchByName = existingCourses.find((ec: any) => ec.name && ec.name.toLowerCase() === c.name.toLowerCase());
          const match = matchByCode || matchByName;
          if (match) {
            duplicates.push({
              path: `curriculum[${idx}].course`,
              level: "course",
              name: c.name,
              existing_id: match.id,
              match: matchByCode ? "code" : "name",
            });
          }
        });
      }
    }
  } catch (err: any) {
    console.warn("[Curriculum Validate] Could not query backend for duplicates:", err.message);
  }

  const dupCount = duplicates.length;
  const strategy_preview = {
    create: {
      created: { ...totals },
      updated: { courses: 0, chapters: 0, topics: 0, subtopics: 0 },
      skipped: { courses: 0, chapters: 0, topics: 0, subtopics: 0 },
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

  return NextResponse.json({
    valid: errors.length === 0,
    schema_version: payload?.schema_version || "1.0",
    totals,
    errors,
    warnings,
    duplicates,
    strategy_preview,
  });
}

/**
 * Imports curriculum JSON document into the database according to chosen strategy.
 */
export async function handleCurriculumImport(
  request: NextRequest,
  backendUrl: string,
  rawAuthHeader: string | null
): Promise<NextResponse> {
  const authHeader = resolveAuthHeader(request, rawAuthHeader);
  const baseApi = getBaseApi(backendUrl);
  const headers: HeadersInit = {
    "Content-Type": "application/json",
    Accept: "application/json",
    ...(authHeader ? { Authorization: authHeader } : {}),
  };

  const pathname = request.nextUrl.pathname;
  const searchParams = request.nextUrl.searchParams;

  const strategy = (searchParams.get("strategy") || "create") as CurriculumImportStrategy;
  
  // Extract department id from URL /curriculum/import/department/:id or query param
  const deptMatch = pathname.match(/\/curriculum\/import\/department\/([^/?]+)/i);
  const targetDeptId = deptMatch ? deptMatch[1] : (searchParams.get("department_id") || searchParams.get("departmentId"));

  let payload: any;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON body" }, { status: 400 });
  }

  // 1. Direct proxy to Laravel backend transactional endpoint
  try {
    const queryParts = [`strategy=${encodeURIComponent(strategy)}`];
    if (targetDeptId) queryParts.push(`department_id=${encodeURIComponent(targetDeptId)}`);
    // The backend import API uses one transactional endpoint. Department
    // scope is passed as department_id; there is no department-specific route.
    const endpoint = `${baseApi}/api/v1/curriculum/import?${queryParts.join("&")}`;

    const backendRes = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });

    const data = await backendRes.json().catch(() => ({}));
    if (backendRes.status === 404 || backendRes.status === 405) {
      // Never fall back to the legacy per-record importer: it is not
      // transactional and can match courses outside the target department.
      return NextResponse.json({
        success: false,
        code: "CURRICULUM_IMPORT_ENDPOINT_UNAVAILABLE",
        message: "The backend does not currently expose the transactional curriculum import endpoint. No curriculum records were changed. Deploy the matching backend import implementation before retrying.",
        backend_status: backendRes.status,
      }, { status: 501 });
    }
    return NextResponse.json(data, { status: backendRes.status });
  } catch (err: any) {
    console.warn("[Curriculum Import] Backend transactional call failed, attempting fallback:", err.message);
  }

  const entries = Array.isArray(payload?.curriculum) ? payload.curriculum : [];
  if (entries.length === 0) {
    return NextResponse.json({ success: false, error: "No curriculum entries found in document" }, { status: 400 });
  }

  const created: CurriculumCounts = { courses: 0, chapters: 0, topics: 0, subtopics: 0 };
  const updated: CurriculumCounts = { courses: 0, chapters: 0, topics: 0, subtopics: 0 };
  const skipped: CurriculumCounts = { courses: 0, chapters: 0, topics: 0, subtopics: 0 };

  // Fetch existing courses to match against
  let existingCourses: any[] = [];
  try {
    const cRes = await fetch(`${baseApi}/api/v1/courses?per_page=500`, {
      headers: { Accept: "application/json", ...(authHeader ? { Authorization: authHeader } : {}) }
    });
    if (cRes.ok) {
      const cJson = await cRes.json();
      existingCourses = extractDataList(cJson);
    }
  } catch {
    existingCourses = [];
  }

  for (const entry of entries) {
    const course = entry.course;
    if (!course || !course.name) continue;

    const deptId = targetDeptId || course.department_id || payload?.department?.id || null;

    // Check if course already exists
    const matchByCode = course.code
      ? existingCourses.find((ec: any) => ec.code && ec.code.toLowerCase() === course.code.toLowerCase())
      : null;
    const matchByName = existingCourses.find(
      (ec: any) => ec.name && ec.name.toLowerCase() === course.name.toLowerCase()
    );
    const existing = matchByCode || matchByName;

    let courseId: number | null = null;

    if (existing) {
      if (strategy === "skip") {
        skipped.courses += 1;
        courseId = existing.id;
      } else if (strategy === "update") {
        try {
          const updateRes = await fetch(`${baseApi}/api/v1/courses/${existing.id}`, {
            method: "PUT",
            headers,
            body: JSON.stringify({
              name: course.name,
              code: course.code || existing.code,
              description: course.description || existing.description,
              credit_hours: course.credit_hours ?? existing.credit_hours,
              year_level: course.year_level ?? existing.year_level,
              semester: course.semester ?? existing.semester,
              is_active: course.is_active !== false,
              ...(deptId ? { department_id: deptId, department_ids: [deptId] } : {}),
            }),
          });
          if (updateRes.ok) {
            updated.courses += 1;
          } else {
            skipped.courses += 1;
          }
        } catch {
          skipped.courses += 1;
        }
        courseId = existing.id;
      } else {
        // strategy === "create": create a duplicate or new course
        try {
          const createRes = await fetch(`${baseApi}/api/v1/courses`, {
            method: "POST",
            headers,
            body: JSON.stringify({
              name: course.name,
              code: course.code || undefined,
              description: course.description || "",
              credit_hours: course.credit_hours ?? null,
              year_level: course.year_level ?? null,
              semester: course.semester ?? null,
              is_active: course.is_active !== false,
              ...(deptId ? { department_id: deptId, department_ids: [deptId] } : {}),
            }),
          });
          if (createRes.ok) {
            const resJson = await createRes.json();
            const createdObj = resJson?.data || resJson;
            courseId = createdObj?.id;
            created.courses += 1;
          }
        } catch {
          courseId = existing.id;
          skipped.courses += 1;
        }
      }
    } else {
      // Course does not exist -> create
      try {
        const createRes = await fetch(`${baseApi}/api/v1/courses`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            name: course.name,
            code: course.code || undefined,
            description: course.description || "",
            credit_hours: course.credit_hours ?? null,
            year_level: course.year_level ?? null,
            semester: course.semester ?? null,
            is_active: course.is_active !== false,
            ...(deptId ? { department_id: deptId, department_ids: [deptId] } : {}),
          }),
        });
        if (createRes.ok) {
          const resJson = await createRes.json();
          const createdObj = resJson?.data || resJson;
          courseId = createdObj?.id;
          created.courses += 1;
        }
      } catch (err: any) {
        console.warn(`[Curriculum Import] Failed to create course ${course.name}:`, err.message);
      }
    }

    if (!courseId) continue;

    // Process chapters for this course
    const chapters = Array.isArray(entry.chapters) ? entry.chapters : [];
    let existingChapters: any[] = [];
    try {
      const chRes = await fetch(`${baseApi}/api/v1/chapters/course/${courseId}`, {
        headers: { Accept: "application/json", ...(authHeader ? { Authorization: authHeader } : {}) }
      });
      if (chRes.ok) {
        const chJson = await chRes.json();
        existingChapters = extractDataList(chJson);
      }
    } catch {
      existingChapters = [];
    }

    for (const chap of chapters) {
      if (!chap.name) continue;
      const existingChap = existingChapters.find(
        (ech: any) => ech.name && ech.name.toLowerCase() === chap.name.toLowerCase()
      );

      let chapterId: number | null = null;

      if (existingChap) {
        if (strategy === "skip") {
          skipped.chapters += 1;
          chapterId = existingChap.id;
        } else if (strategy === "update") {
          try {
            const upRes = await fetch(`${baseApi}/api/v1/chapters/${existingChap.id}`, {
              method: "PUT",
              headers,
              body: JSON.stringify({
                name: chap.name,
                order_index: chap.order_index ?? existingChap.order_index ?? 1,
                description: chap.description || existingChap.description || "",
                is_active: chap.is_active !== false,
              }),
            });
            if (upRes.ok) {
              updated.chapters += 1;
            } else {
              skipped.chapters += 1;
            }
          } catch {
            skipped.chapters += 1;
          }
          chapterId = existingChap.id;
        } else {
          // create
          try {
            const crRes = await fetch(`${baseApi}/api/v1/chapters`, {
              method: "POST",
              headers,
              body: JSON.stringify({
                course_id: courseId,
                name: chap.name,
                order_index: chap.order_index ?? 1,
                description: chap.description || "",
                is_active: chap.is_active !== false,
              }),
            });
            if (crRes.ok) {
              const resJson = await crRes.json();
              chapterId = (resJson?.data || resJson)?.id;
              created.chapters += 1;
            }
          } catch {
            chapterId = existingChap.id;
            skipped.chapters += 1;
          }
        }
      } else {
        // create chapter
        try {
          const crRes = await fetch(`${baseApi}/api/v1/chapters`, {
            method: "POST",
            headers,
            body: JSON.stringify({
              course_id: courseId,
              name: chap.name,
              order_index: chap.order_index ?? 1,
              description: chap.description || "",
              is_active: chap.is_active !== false,
            }),
          });
          if (crRes.ok) {
            const resJson = await crRes.json();
            chapterId = (resJson?.data || resJson)?.id;
            created.chapters += 1;
          }
        } catch (err: any) {
          console.warn(`[Curriculum Import] Failed to create chapter ${chap.name}:`, err.message);
        }
      }

      if (!chapterId) continue;

      // Process topics for this chapter
      const topics = Array.isArray(chap.topics) ? chap.topics : [];
      let existingTopics: any[] = [];
      try {
        const tpRes = await fetch(`${baseApi}/api/v1/topics?chapter_id=${chapterId}&per_page=100`, {
          headers: { Accept: "application/json", ...(authHeader ? { Authorization: authHeader } : {}) }
        });
        if (tpRes.ok) {
          const tpJson = await tpRes.json();
          existingTopics = extractDataList(tpJson);
        }
      } catch {
        existingTopics = [];
      }

      for (const topic of topics) {
        const topicName = topic.name || topic.topic_name;
        if (!topicName) continue;

        const existingTopic = existingTopics.find(
          (etp: any) =>
            (etp.topic_name && etp.topic_name.toLowerCase() === topicName.toLowerCase()) ||
            (etp.name && etp.name.toLowerCase() === topicName.toLowerCase())
        );

        let topicId: number | null = null;

        if (existingTopic) {
          if (strategy === "skip") {
            skipped.topics += 1;
            topicId = existingTopic.id;
          } else if (strategy === "update") {
            try {
              const upRes = await fetch(`${baseApi}/api/v1/topics/${existingTopic.id}`, {
                method: "PUT",
                headers,
                body: JSON.stringify({
                  topic_name: topicName,
                  description: topic.description || existingTopic.description || "",
                }),
              });
              if (upRes.ok) {
                updated.topics += 1;
              } else {
                skipped.topics += 1;
              }
            } catch {
              skipped.topics += 1;
            }
            topicId = existingTopic.id;
          } else {
            // create
            try {
              const crRes = await fetch(`${baseApi}/api/v1/topics`, {
                method: "POST",
                headers,
                body: JSON.stringify({
                  chapter_id: chapterId,
                  topic_name: topicName,
                  description: topic.description || "",
                }),
              });
              if (crRes.ok) {
                const resJson = await crRes.json();
                topicId = (resJson?.data || resJson)?.id;
                created.topics += 1;
              }
            } catch {
              topicId = existingTopic.id;
              skipped.topics += 1;
            }
          }
        } else {
          // create topic
          try {
            const crRes = await fetch(`${baseApi}/api/v1/topics`, {
              method: "POST",
              headers,
              body: JSON.stringify({
                chapter_id: chapterId,
                topic_name: topicName,
                description: topic.description || "",
              }),
            });
            if (crRes.ok) {
              const resJson = await crRes.json();
              topicId = (resJson?.data || resJson)?.id;
              created.topics += 1;
            }
          } catch (err: any) {
            console.warn(`[Curriculum Import] Failed to create topic ${topicName}:`, err.message);
          }
        }

        if (!topicId) continue;

        // Process subtopics
        const subtopics = Array.isArray(topic.subtopics) ? topic.subtopics : [];
        for (const sub of subtopics) {
          const subTitle = sub.title || sub.name;
          if (!subTitle) continue;
          try {
            const subRes = await fetch(`${baseApi}/api/v1/subtopics`, {
              method: "POST",
              headers,
              body: JSON.stringify({
                topic_id: topicId,
                title: subTitle,
                content: sub.content || sub.description || "",
              }),
            });
            if (subRes.ok) {
              created.subtopics += 1;
            } else {
              skipped.subtopics += 1;
            }
          } catch {
            skipped.subtopics += 1;
          }
        }
      }
    }
  }

  return NextResponse.json({
    success: true,
    strategy,
    created,
    updated,
    skipped,
  });
}
