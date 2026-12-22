import { NextRequest, NextResponse } from "next/server";

function testLoginEnabled(): boolean {
  return process.env.NODE_ENV === "development" && process.env.ENABLE_TEST_LOGIN === "true";
}

export async function POST(request: NextRequest) {
  // This mock endpoint must never be exposed by production or preview builds.
  if (!testLoginEnabled()) {
    return NextResponse.json({ success: false, message: "Not found" }, { status: 404 });
  }

  try {
    const body = await request.json();
    const email = typeof body?.email === "string" ? body.email : "local-test@example.invalid";

    return NextResponse.json({
      success: true,
      message: "Local test login successful",
      data: {
        user: {
          id: "local-test-user",
          name: "Local Test User",
          email,
          role: "admin",
          is_active: true,
          must_change_password: false,
          email_verified_at: null,
        },
        token: "local-development-only-token",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Test login failed", message: "Invalid JSON request body" },
      { status: 400 },
    );
  }
}

export async function GET() {
  if (!testLoginEnabled()) {
    return NextResponse.json({ success: false, message: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ message: "Local test login endpoint working" });
}
