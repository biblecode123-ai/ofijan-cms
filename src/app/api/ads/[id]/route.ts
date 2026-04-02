import { NextRequest, NextResponse } from "next/server";
import { adsData, getAdById, type AdItem } from "../data";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params;
    const id = parseInt(resolvedParams.id);
    const ad = getAdById(id);

    if (!ad) {
      return NextResponse.json({ error: "Ad not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: ad });
  } catch (error) {
    console.error("[GET Ad] Error:", error);
    return NextResponse.json({ error: "Failed to fetch ad" }, { status: 500 });
  }
}

export async function PUT(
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

    const contentType = request.headers.get("content-type") || "";
    let updateData: Partial<AdItem> = {};

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const title = formData.get("title");
      const description = formData.get("description");
      const ad_type = formData.get("ad_type");
      const placement = formData.get("placement");
      const start_date = formData.get("start_date");
      const expiration_date = formData.get("expiration_date");
      const is_active = formData.get("is_active");
      const is_slideshow = formData.get("is_slideshow");
      const slideshow_timer = formData.get("slideshow_timer");

      if (title) updateData.title = title as string;
      if (description) updateData.description = description as string;
      if (ad_type) updateData.ad_type = ad_type as AdItem["ad_type"];
      if (placement) updateData.placement = placement as AdItem["placement"];
      if (start_date) updateData.start_date = start_date as string;
      if (expiration_date) updateData.expiration_date = expiration_date as string;
      if (is_active !== null) updateData.is_active = is_active === "true";
      if (is_slideshow !== null) updateData.is_slideshow = is_slideshow === "true";
      if (slideshow_timer) updateData.slideshow_timer = Number(slideshow_timer);
    } else {
      updateData = await request.json();
    }

    adsData[adIndex] = {
      ...adsData[adIndex],
      ...updateData,
      updated_at: new Date().toISOString(),
    };

    return NextResponse.json({
      success: true,
      data: adsData[adIndex],
    });
  } catch (error: any) {
    console.error("[PUT Ad] Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update ad" },
      { status: 500 }
    );
  }
}

export async function DELETE(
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

    adsData.splice(adIndex, 1);

    return NextResponse.json({
      success: true,
      message: "Ad deleted successfully",
    });
  } catch (error) {
    console.error("[DELETE Ad] Error:", error);
    return NextResponse.json({ error: "Failed to delete ad" }, { status: 500 });
  }
}
