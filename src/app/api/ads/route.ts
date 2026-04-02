import { NextRequest, NextResponse } from "next/server";
import { adsData, getNextId, getAdsStats, type AdItem } from "./data";

export async function GET() {
  try {
    return NextResponse.json({ success: true, data: adsData });
  } catch (error) {
    console.error("[GET Ads] Error:", error);
    return NextResponse.json({ error: "Failed to fetch ads" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get("content-type") || "";

    let title = "";
    let description = "";
    let ad_type = "banner";
    let placement = "sidebar";
    let start_date = new Date().toISOString().split("T")[0];
    let expiration_date = new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0];
    let is_active = true;
    let is_slideshow = false;
    let slideshow_timer = 5000;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      title = (formData.get("title") as string) || "";
      description = (formData.get("description") as string) || "";
      ad_type = (formData.get("ad_type") as string) || "banner";
      placement = (formData.get("placement") as string) || "sidebar";
      start_date = (formData.get("start_date") as string) || start_date;
      expiration_date = (formData.get("expiration_date") as string) || expiration_date;
      is_active = formData.get("is_active") === "true";
      is_slideshow = formData.get("is_slideshow") === "true";
      slideshow_timer = Number(formData.get("slideshow_timer")) || 5000;
    } else {
      const body = await request.json();
      title = body.title || "";
      description = body.description || "";
      ad_type = body.ad_type || "banner";
      placement = body.placement || "sidebar";
      start_date = body.start_date || start_date;
      expiration_date = body.expiration_date || expiration_date;
      is_active = body.is_active ?? true;
      is_slideshow = body.is_slideshow ?? false;
      slideshow_timer = body.slideshow_timer || 5000;
    }

    if (!title.trim()) {
      return NextResponse.json({ error: "Title is required" }, { status: 400 });
    }

    const newAd: AdItem = {
      id: getNextId(),
      title,
      description,
      ad_type: ad_type as AdItem["ad_type"],
      placement: placement as AdItem["placement"],
      start_date,
      expiration_date,
      is_active,
      is_slideshow,
      slideshow_timer,
      media: [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    adsData.push(newAd);

    return NextResponse.json({ success: true, data: newAd }, { status: 201 });
  } catch (error: any) {
    console.error("[POST Ad] Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to create advertisement" },
      { status: 500 }
    );
  }
}
