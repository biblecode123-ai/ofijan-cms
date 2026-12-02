import { NextRequest } from "next/server";
import { handleImport } from "@/lib/question-bank-route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(request: NextRequest) {
  return handleImport(request);
}
