import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  return NextResponse.json(
    {
      success: true,
      data: [],
      meta: { pagination: { current_page: 1, per_page: 0, total: 0, total_pages: 0 } },
    },
    { status: 200 }
  );
}

export async function POST(request: NextRequest) {
  return NextResponse.json(
    { success: true, message: "LIVE sessions are not available.", data: null },
    { status: 200 }
  );
}

export async function PUT(request: NextRequest) {
  return NextResponse.json(
    { success: true, message: "LIVE sessions are not available.", data: null },
    { status: 200 }
  );
}

export async function DELETE(request: NextRequest) {
  return NextResponse.json(
    { success: true, message: "LIVE sessions are not available.", data: null },
    { status: 200 }
  );
}
