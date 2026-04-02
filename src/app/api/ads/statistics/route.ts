import { NextResponse } from "next/server";
import { getAdsStats } from "../data";

export async function GET() {
  try {
    const stats = getAdsStats();
    return NextResponse.json(stats);
  } catch (error) {
    console.error("[GET Ads Stats] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch ad statistics" },
      { status: 500 }
    );
  }
}
