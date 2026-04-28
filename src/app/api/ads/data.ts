export interface AdMedia {
  id: number;
  ad_id: number;
  url: string;
  media_type: "image" | "video";
  caption?: string;
  sort_order: number;
}

export interface AdItem {
  id: number;
  title: string;
  description: string;
  ad_type: "banner" | "popup" | "video" | "text";
  media_url?: string;
  placement: "header" | "sidebar" | "footer" | "content";
  start_date: string;
  expiration_date: string;
  is_active: boolean;
  slideshow_timer?: number;
  is_slideshow: boolean;
  media?: AdMedia[];
  created_at?: string;
  updated_at?: string;
}

let nextId = 7;

export const adsData: AdItem[] = [
  {
    id: 1,
    title: "Summer Scholarship 2026",
    description: "Apply now for fully funded scholarships across Europe and Asia. Limited time offer for qualified students.",
    ad_type: "banner",
    media_url: "/images/ads/scholarship-banner.jpg",
    placement: "header",
    start_date: "2026-03-01",
    expiration_date: "2026-06-30",
    is_active: true,
    is_slideshow: false,
    slideshow_timer: 5000,
    media: [{ id: 1, ad_id: 1, url: "/images/ads/scholarship-banner.jpg", media_type: "image", sort_order: 0 }],
    created_at: "2026-03-01T10:00:00Z",
    updated_at: "2026-03-01T10:00:00Z",
  },
  {
    id: 2,
    title: "Premium Plan Discount",
    description: "Get 50% off on all premium subscriptions this month. Unlock unlimited exams and AI explanations.",
    ad_type: "popup",
    media_url: "/images/ads/premium-popup.jpg",
    placement: "content",
    start_date: "2026-03-15",
    expiration_date: "2026-04-15",
    is_active: false,
    is_slideshow: false,
    slideshow_timer: 5000,
    media: [{ id: 2, ad_id: 2, url: "/images/ads/premium-popup.jpg", media_type: "image", sort_order: 0 }],
    created_at: "2026-03-15T08:00:00Z",
    updated_at: "2026-03-15T08:00:00Z",
  },
  {
    id: 3,
    title: "New Biology Course Launch",
    description: "Explore our comprehensive Biology course with 500+ practice questions and video explanations.",
    ad_type: "banner",
    media_url: "/images/ads/biology-course.jpg",
    placement: "sidebar",
    start_date: "2026-02-01",
    expiration_date: "2026-05-31",
    is_active: true,
    is_slideshow: true,
    slideshow_timer: 4000,
    media: [
      { id: 3, ad_id: 3, url: "/images/ads/biology-1.jpg", media_type: "image", sort_order: 0 },
      { id: 4, ad_id: 3, url: "/images/ads/biology-2.jpg", media_type: "image", sort_order: 1 },
    ],
    created_at: "2026-02-01T12:00:00Z",
    updated_at: "2026-02-01T12:00:00Z",
  },
  {
    id: 4,
    title: "Exam Tips Newsletter",
    description: "Subscribe to our weekly newsletter for exam tips, study strategies, and success stories.",
    ad_type: "text",
    placement: "footer",
    start_date: "2026-01-01",
    expiration_date: "2026-12-31",
    is_active: false,
    is_slideshow: false,
    slideshow_timer: 5000,
    media: [],
    created_at: "2026-01-01T09:00:00Z",
    updated_at: "2026-03-20T14:00:00Z",
  },
  {
    id: 5,
    title: "Video Tutorial Series",
    description: "Watch our new video tutorial series covering Mathematics, Physics, and Chemistry.",
    ad_type: "video",
    media_url: "/images/ads/tutorial-video.mp4",
    placement: "content",
    start_date: "2026-03-20",
    expiration_date: "2026-07-20",
    is_active: true,
    is_slideshow: false,
    slideshow_timer: 5000,
    media: [{ id: 5, ad_id: 5, url: "/images/ads/tutorial-video.mp4", media_type: "video", sort_order: 0 }],
    created_at: "2026-03-20T16:00:00Z",
    updated_at: "2026-03-20T16:00:00Z",
  },
  {
    id: 6,
    title: "Summer Learning Camp 2026",
    description: "Join our intensive summer learning camp for exam preparation. Expert tutors and comprehensive study materials included.",
    ad_type: "banner",
    media_url: "/images/ads/summer-camp.jpg",
    placement: "header",
    start_date: "2026-04-01",
    expiration_date: "2026-08-31",
    is_active: true,
    is_slideshow: false,
    slideshow_timer: 5000,
    media: [{ id: 6, ad_id: 6, url: "/images/ads/summer-camp.jpg", media_type: "image", sort_order: 0 }],
    created_at: "2026-04-01T10:00:00Z",
    updated_at: "2026-04-01T10:00:00Z",
  },
];

export function getNextId(): number {
  return nextId++;
}

export function getAdById(id: number): AdItem | undefined {
  return adsData.find((ad) => ad.id === id);
}

export function getAdsStats() {
  const now = new Date();
  const active = adsData.filter((ad) => ad.is_active && new Date(ad.expiration_date) > now && new Date(ad.start_date) <= now);
  const expired = adsData.filter((ad) => new Date(ad.expiration_date) <= now);
  const scheduled = adsData.filter((ad) => new Date(ad.start_date) > now);

  const byPlacement = ["header", "sidebar", "content", "footer"].map((placement) => ({
    placement,
    count: adsData.filter((ad) => ad.placement === placement).length,
  }));

  const byType = ["banner", "popup", "video", "text"].map((type) => ({
    type,
    count: adsData.filter((ad) => ad.ad_type === type).length,
  }));

  return {
    total_ads: adsData.length,
    active_ads: active.length,
    expired_ads: expired.length,
    scheduled_ads: scheduled.length,
    inactive_ads: adsData.filter((ad) => !ad.is_active).length,
    ads_by_placement: byPlacement,
    ads_by_type: byType,
  };
}
