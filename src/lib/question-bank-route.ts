import { NextRequest, NextResponse } from "next/server";
import {
  buildQuestionBankPlan,
  backendStatusOf,
  importResultOf,
  normalizeStrategy,
  runQuestionBankImport,
  type ImportStrategy,
} from "@/lib/question-bank-import";

export interface ParsedRequest {
  token: string;
  departmentId: number;
  departmentName: string | null;
  strategy: ImportStrategy;
  document: any;
}

export function bearerToken(request: NextRequest): string | null {
  const header = request.headers.get("authorization") || "";
  if (!header.toLowerCase().startsWith("bearer ")) return null;
  const token = header.slice(7).trim();
  return token || null;
}

export async function parseImportRequest(
  request: NextRequest
): Promise<{ ok: true; value: ParsedRequest } | { ok: false; response: NextResponse }> {
  const token = bearerToken(request);
  if (!token) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: "Authentication required. Sign in as an administrator." },
        { status: 401 }
      ),
    };
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: "The request body must be valid JSON." },
        { status: 400 }
      ),
    };
  }

  const departmentId = Number(body?.department_id);
  if (!Number.isInteger(departmentId) || departmentId <= 0) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: "A valid department_id is required." },
        { status: 422 }
      ),
    };
  }

  const document = body?.document ?? body?.document_json ?? body?.json ?? null;
  if (document == null) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: "The uploaded JSON document is missing." },
        { status: 422 }
      ),
    };
  }

  return {
    ok: true,
    value: {
      token,
      departmentId,
      departmentName: body?.department_name ? String(body.department_name) : null,
      strategy: normalizeStrategy(body?.strategy),
      document,
    },
  };
}

function failureResponse(error: any) {
  const status = backendStatusOf(error);
  const importResult = importResultOf(error);
  return NextResponse.json(
    {
      success: false,
      message: error?.message || "The import request failed.",
      ...(importResult ? { data: importResult } : {}),
      ...(status === 401 ? { code: "UNAUTHENTICATED" } : {}),
    },
    { status: status >= 400 && status <= 599 ? status : 500 }
  );
}

export async function handleValidate(request: NextRequest) {
  const parsed = await parseImportRequest(request);
  if (!parsed.ok) return parsed.response;
  const { value } = parsed;

  try {
    const { report } = await buildQuestionBankPlan(value.document, {
      token: value.token,
      departmentId: value.departmentId,
      departmentName: value.departmentName,
      strategy: value.strategy,
    });
    return NextResponse.json({ success: true, data: report, ...report });
  } catch (error: any) {
    return failureResponse(error);
  }
}

export async function handleImport(request: NextRequest) {
  const parsed = await parseImportRequest(request);
  if (!parsed.ok) return parsed.response;
  const { value } = parsed;

  try {
    const result = await runQuestionBankImport(value.document, {
      token: value.token,
      departmentId: value.departmentId,
      departmentName: value.departmentName,
      strategy: value.strategy,
    });
    return NextResponse.json({
      success: true,
      message: `Imported ${result.imported} question(s), updated ${result.updated}, skipped ${result.skipped}.`,
      data: result,
    });
  } catch (error: any) {
    return failureResponse(error);
  }
}
