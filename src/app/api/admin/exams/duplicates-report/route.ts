import { NextRequest, NextResponse } from "next/server";
import { getBackendBaseUrl } from "@/lib/backend-url";
import {
  findDuplicateGroups,
  countRemovableExams,
  pickKeepExam,
  findJunkReasons,
  type DuplicateGroup,
} from "@/lib/exam-duplicates";
import type { Exam } from "@/lib/api";
import {
  getIgnoredExamIds,
  setIgnoredExamIds,
  addIgnoredExamId,
  removeIgnoredExamId,
  clearIgnoredExamIds,
} from "@/lib/duplicates-report-store";

/**
 * Server-side duplicate-exam report.
 *
 * GET  /api/admin/exams/duplicates-report
 *      Fetches ALL exams from the backend (server-to-server), runs the same
 *      pure scan the client used to run (findDuplicateGroups + junk sweep),
 *      applies the SHARED ignore list, and returns groups + junk + summary.
 *      No data page load, no per-browser localStorage.
 *
 * PUT  /api/admin/exams/duplicates-report
 *      Body: { ignore_exam_ids?: number[] } (replace) or { add?: number[] } /
 *      { remove?: number[] } for single toggles. Returns the new list.
 *      DELETE clears the list entirely.
 *
 * Auth: requires the caller's Bearer token (forwarded to the backend for the
 * exam fetch). Same pattern as /api/admin/api-probe — the CMS admin layout
 * gates the page; this handler rejects tokenless calls.
 */

const BACKEND = getBackendBaseUrl().replace(/\/api\/?$/, "");

function requireAuth(request: NextRequest): string | null {
  const authHeader = request.headers.get("authorization") || "";
  if (!authHeader.startsWith("Bearer ")) return null;
  return authHeader;
}

/** Fetch every exam from the Laravel backend using the caller's token. */
async function fetchAllExams(authHeader: string): Promise<Exam[]> {
  // fetchAllPages-style walk: /exams?per_page=500 then follow cursor pages.
  const perPage = 500;
  let page = 1;
  const exams: Exam[] = [];
  let sawWrapped = false;

  for (let safety = 0; safety < 50; safety++) {
    const url = `${BACKEND}/api/v1/exams?per_page=${perPage}&page=${page}&include_inactive=true`;
    const res = await fetch(url, {
      headers: {
        Accept: "application/json",
        "X-Requested-With": "XMLHttpRequest",
        Authorization: authHeader,
      },
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(`Backend /exams returned ${res.status}`);
    }

    const payload = await res.json();

    if (Array.isArray(payload)) {
      exams.push(...payload);
      break; // plain array = no pagination contract
    }

    const rows = payload?.data;
    if (!Array.isArray(rows)) {
      throw new Error("Backend /exams returned an unexpected shape");
    }
    sawWrapped = true;
    exams.push(...rows);

    const lastPage = Number(payload?.last_page ?? page);
    if (page >= lastPage) break;
    page += 1;
  }
  void sawWrapped;

  return exams;
}

interface ReportSummary {
  exam_count: number;
  group_count: number;
  removable_count: number;
  junk_count: number;
}

export async function GET(request: NextRequest) {
  const authHeader = requireAuth(request);
  if (!authHeader) {
    return NextResponse.json(
      { error: "Authentication required", message: "Missing Bearer token" },
      { status: 401 }
    );
  }

  const includeJunk = request.nextUrl.searchParams.get("include_junk") !== "false";

  try {
    const exams = await fetchAllExams(authHeader);

    const ignored = new Set(getIgnoredExamIds());

    const groups: DuplicateGroup[] = findDuplicateGroups(exams).filter(
      (g) => !g.exams.some((e) => ignored.has(e.id))
    );

    // Compact group rows — the page needs ids/titles/metadata, not full records.
    const compactGroups = groups.map((g) => {
      const keep = pickKeepExam(g.exams);
      return {
        key: g.key,
        exact: g.exact,
        keep_exam_id: keep.id,
        keep_title: keep.exam_title ?? "",
        exams: g.exams.map((e) => ({
          id: e.id,
          exam_title: e.exam_title ?? "",
          is_active: !!e.is_active,
          total_time: e.total_time ?? null,
          total_questions: e.total_questions ?? e.exam_questions?.length ?? null,
          created_at: e.created_at ?? null,
        })),
      };
    });

    const junk = includeJunk
      ? exams
          .flatMap((e) => {
            const reasons = findJunkReasons(e);
            return reasons.length === 0
              ? []
              : [
                  {
                    id: e.id,
                    exam_title: e.exam_title ?? "",
                    reasons,
                    is_active: !!e.is_active,
                    total_time: e.total_time ?? null,
                  },
                ];
          })
          .sort((a, b) => a.id - b.id)
      : [];

    const summary: ReportSummary = {
      exam_count: exams.length,
      group_count: groups.length,
      removable_count: countRemovableExams(groups),
      junk_count: junk.length,
    };

    return NextResponse.json({
      generated_at: new Date().toISOString(),
      ignored_exam_ids: getIgnoredExamIds(),
      summary,
      groups: compactGroups,
      junk,
    });
  } catch (err: any) {
    console.error("[duplicates-report] scan failed:", err?.message);
    return NextResponse.json(
      { error: "Scan failed", message: err?.message || "Could not scan exams" },
      { status: 502 }
    );
  }
}

export async function PUT(request: NextRequest) {
  const authHeader = requireAuth(request);
  if (!authHeader) {
    return NextResponse.json(
      { error: "Authentication required", message: "Missing Bearer token" },
      { status: 401 }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    let ids: number[] = [];

    if (Array.isArray(body?.ignore_exam_ids)) {
      ids = setIgnoredExamIds(body.ignore_exam_ids);
    } else if (Array.isArray(body?.add)) {
      for (const id of body.add) {
        const n = Number(id);
        if (!Number.isFinite(n) || n <= 0) {
          return NextResponse.json({ error: "Invalid exam id in 'add'" }, { status: 400 });
        }
        ids = addIgnoredExamId(n);
      }
    } else if (Array.isArray(body?.remove)) {
      for (const id of body.remove) {
        const n = Number(id);
        if (!Number.isFinite(n) || n <= 0) {
          return NextResponse.json({ error: "Invalid exam id in 'remove'" }, { status: 400 });
        }
        ids = removeIgnoredExamId(n);
      }
    } else {
      return NextResponse.json(
        { error: "Invalid body", message: "Expected ignore_exam_ids, add, or remove" },
        { status: 400 }
      );
    }

    return NextResponse.json({ ignored_exam_ids: ids });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Invalid request", message: err?.message || "Bad request" },
      { status: 400 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const authHeader = requireAuth(request);
  if (!authHeader) {
    return NextResponse.json(
      { error: "Authentication required", message: "Missing Bearer token" },
      { status: 401 }
    );
  }
  return NextResponse.json({ ignored_exam_ids: clearIgnoredExamIds() });
}
