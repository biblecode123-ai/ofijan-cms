import { NextRequest, NextResponse } from "next/server";

function isLocalDevelopment(): boolean {
  return process.env.NODE_ENV === "development";
}

export async function GET() {
  if (!isLocalDevelopment()) {
    return NextResponse.json({ message: "Not found" }, { status: 404 });
  }

  return NextResponse.json({
    message: "API test route working",
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
  });
}

export async function POST(request: NextRequest) {
  if (!isLocalDevelopment()) {
    return NextResponse.json({ message: "Not found" }, { status: 404 });
  }

  try {
    const body = await request.json();
    return NextResponse.json({
      message: "API test POST route working",
      received: body,
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON", message: "Request body must contain valid JSON" },
      { status: 400 },
    );
  }
}
