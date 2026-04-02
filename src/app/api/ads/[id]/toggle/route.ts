import { NextRequest, NextResponse } from "next/server";
import { adsData } from "../../data";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params;
    const id = parseInt(resolvedParams.id);
    const adIndex = adsData.findIndex((ad) => ad.id === id);

    if (adIndex === -1) {
      return NextResponse.json({ error: "Ad not found" }, { status: 404 });
    }

    adsData[adIndex].is_active = !adsData[adIndex].is_active;
    adsData[adIndex].updated_at = new Date().toISOString();

    return NextResponse.json({
      success: true,
      data: adsData[adIndex],
    });
  } catch (error) {
    console.error("[Toggle Ad] Error:", error);
    return NextResponse.json(
      { error: "Failed to toggle ad status" },
      { status: 500 }
    );
  }
}
