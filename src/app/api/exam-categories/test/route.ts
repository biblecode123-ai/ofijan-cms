import { NextResponse } from "next/server";

export async function GET() {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json({ message: "Not found" }, { status: 404 });
  }

  return NextResponse.json({
    success: true,
    message: "Exam categories API is working",
    timestamp: new Date().toISOString(),
  });
}
