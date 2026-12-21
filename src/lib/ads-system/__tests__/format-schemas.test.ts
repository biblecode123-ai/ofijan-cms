import { describe, it, expect } from "vitest";
import {
  campaignActions,
  computeCtr,
  defaultDateRange,
  formatMoney,
  formatNumber,
  formatPercent,
  humanize,
  needsPaymentOverride,
  parseAspectRatio,
  progressPct,
} from "../format";
import {
  agreementSchema,
  emptyCampaignForm,
  formToCampaignInput,
  placementChoices,
  presetCategoryRules,
  validateCampaignForm,
  validateCampaignStep,
  validateCreativeFile,
  validatePlacementEdit,
  validateThumbnail,
  type CampaignFormValues,
} from "../schemas";
import type { Placement } from "../types";

function form(overrides: Partial<CampaignFormValues> = {}): CampaignFormValues {
  return {
    ...emptyCampaignForm(new Date("2026-12-21T10:00:00")),
    advertiser_id: "3",
    agreement_id: "9",
    campaign_name: "Exit exam sponsorship",
    placements: [{ placement_key: "exit_exam_banner", channel: "website" }],
    ...overrides,
  };
}

function placement(key: string, channels: ("website" | "android")[]): Placement {
  return {
    id: key.length,
    placement_key: key,
    placement_name: key,
    description: null,
    supported_channels: channels,
    supported_formats: ["image"],
    aspect_ratio: "8:1",
    recommended_width: 1200,
    recommended_height: 150,
    maximum_creatives: 3,
    frequency_cap_daily: null,
    cooldown_seconds: null,
    is_active: true,
    priority: 50,
    legacy_placement: null,
  };
}

describe("format helpers", () => {
  it("computes CTR as clicks / impressions × 100 with two decimals", () => {
    expect(computeCtr(3, 200)).toBe(1.5);
    expect(computeCtr(1, 3)).toBe(33.33);
    expect(computeCtr(5, 0)).toBe(0);
    expect(computeCtr(null, undefined)).toBe(0);
  });

  it("formats numbers, percentages and money", () => {
    expect(formatNumber(1234567)).toBe("1,234,567");
    expect(formatNumber("abc")).toBe("0");
    expect(formatPercent(2.5)).toBe("2.50%");
    expect(formatPercent(undefined)).toBe("0.00%");
    expect(formatMoney(25000)).toBe("ETB 25,000.00");
    expect(formatMoney("99.5", "usd")).toBe("USD 99.50");
    expect(humanize("pending_approval")).toBe("Pending approval");
  });

  it("parses aspect ratios", () => {
    expect(parseAspectRatio("8:1")).toBe(8);
    expect(parseAspectRatio("6.4:1")).toBe(6.4);
    expect(parseAspectRatio("4:3")).toBeCloseTo(1.3333, 3);
    expect(parseAspectRatio("wide")).toBeNull();
    expect(parseAspectRatio(null)).toBeNull();
  });

  it("defaults the date range to the last 30 days including today", () => {
    expect(defaultDateRange(30, new Date("2026-12-21T12:00:00"))).toEqual({ from: "2026-11-22", to: "2026-12-21" });
  });

  it("caps target progress and handles missing targets", () => {
    expect(progressPct(50, 200)).toBe(25);
    expect(progressPct(500, 200)).toBe(100);
    expect(progressPct(10, null)).toBeNull();
  });

  it("offers status actions per campaign status", () => {
    expect(campaignActions("draft")).toEqual(["submit", "cancel"]);
    expect(campaignActions("pending_approval")).toEqual(["approve", "reject", "cancel"]);
    expect(campaignActions("running")).toContain("pause");
    expect(campaignActions("paused")).toContain("resume");
    expect(campaignActions("completed")).toEqual([]);
    expect(needsPaymentOverride("partially_paid", true)).toBe(true);
    expect(needsPaymentOverride("paid", true)).toBe(false);
    expect(needsPaymentOverride(undefined, false)).toBe(false);
  });
});

describe("campaign wizard validation", () => {
  it("needs an agreement or an exception reason", () => {
    expect(validateCampaignStep("advertiser", form())).toEqual({});
    expect(validateCampaignStep("advertiser", form({ agreement_id: "" }))).toHaveProperty("agreement_id");
    expect(validateCampaignStep("advertiser", form({ advertiser_id: "" }))).toHaveProperty("advertiser_id");
    expect(validateCampaignStep("advertiser", form({ agreement_id: "", use_exception: true, agreement_exception_reason: "ok" }))).toHaveProperty(
      "agreement_exception_reason",
    );
    expect(
      validateCampaignStep("advertiser", form({ agreement_id: "", use_exception: true, agreement_exception_reason: "Internal promotion" })),
    ).toEqual({});
  });

  it("checks details, channels, placements, schedule and limits", () => {
    expect(validateCampaignStep("details", form({ campaign_name: " " }))).toHaveProperty("campaign_name");
    expect(validateCampaignStep("details", form({ priority: "101" }))).toHaveProperty("priority");
    expect(validateCampaignStep("channels", form({ channels: [] }))).toHaveProperty("channels");
    expect(validateCampaignStep("placements", form({ placements: [] }))).toHaveProperty("placements");
    expect(validateCampaignStep("schedule", form({ start_at: "2027-01-02T10:00", end_at: "2027-01-01T10:00" }))).toHaveProperty("end_at");
    expect(validateCampaignStep("limits", form({ frequency_cap_daily: "-1" }))).toHaveProperty("frequency_cap_daily");
    expect(validateCampaignStep("limits", form({ frequency_cap_daily: "3", daily_limit: "" }))).toEqual({});
    expect(validateCampaignForm(form())).toEqual({});
  });

  it("builds the API payload, sending only placements on chosen channels", () => {
    const input = formToCampaignInput(
      form({
        channels: ["website"],
        placements: [
          { placement_key: "exit_exam_banner", channel: "website" },
          { placement_key: "app_home_banner", channel: "android" },
        ],
        frequency_cap_daily: "2",
        targeting: [{ rule_type: "category", value: "exit-exam", mode: "include" }],
      }),
    );
    expect(input.advertiser_id).toBe(3);
    expect(input.agreement_id).toBe(9);
    expect(input.agreement_exception_reason).toBeNull();
    expect(input.placements).toEqual([{ placement_key: "exit_exam_banner", channel: "website" }]);
    expect(input.frequency_cap_daily).toBe(2);
    expect(input.frequency_cap_total).toBeNull();
    expect(input.priority).toBe(50);
    expect(input.start_at).toMatch(/Z$/);

    const exception = formToCampaignInput(form({ use_exception: true, agreement_exception_reason: " Internal " }));
    expect(exception.agreement_id).toBeNull();
    expect(exception.agreement_exception_reason).toBe("Internal");
  });

  it("filters placements by channel and placement support", () => {
    const list = [placement("site_popup", ["website"]), placement("gat_banner", ["website", "android"]), placement("app_home_banner", ["android"])];
    expect(placementChoices(list, ["android"]).map((c) => c.placement.placement_key)).toEqual(["gat_banner", "app_home_banner"]);
    expect(placementChoices(list, ["website", "android"])).toHaveLength(4);
  });

  it("adds Exit Exam and GAT presets as include category rules without duplicates", () => {
    const categories = [
      { id: 1, name: "Exit Exam", slug: "exit-exam" },
      { id: 2, name: "GAT", slug: "gat" },
      { id: 3, name: "Model Exit", slug: "model-exit-exam" },
    ];
    const exit = presetCategoryRules(categories, "exit");
    expect(exit).toEqual([
      { rule_type: "category", value: "exit-exam", mode: "include" },
      { rule_type: "category", value: "model-exit-exam", mode: "include" },
    ]);
    expect(presetCategoryRules(categories, "exit", exit)).toHaveLength(2);
    expect(presetCategoryRules(categories, "gat", exit)).toHaveLength(3);
  });
});

describe("other form validation", () => {
  it("requires agreement end on or after start and a valid amount", () => {
    const base = {
      advertiser_id: "1",
      agreement_number: "",
      title: "Sponsorship",
      description: "",
      total_amount: "25000",
      currency: "ETB",
      start_date: "2027-01-01",
      end_date: "2027-03-31",
      payment_terms: "",
      channels: ["website" as const],
      placement_keys: [],
      target_audience: "",
      deliverables: "",
      special_conditions: "",
      internal_notes: "",
      allow_exclusive: false,
    };
    expect(agreementSchema.safeParse(base).success).toBe(true);
    expect(agreementSchema.safeParse({ ...base, end_date: "2026-12-01" }).success).toBe(false);
    expect(agreementSchema.safeParse({ ...base, total_amount: "12,000" }).success).toBe(false);
    expect(agreementSchema.safeParse({ ...base, currency: "BIRR" }).success).toBe(false);
  });

  it("checks creative file types and sizes", () => {
    const png = new File([new Uint8Array(10)], "a.png", { type: "image/png" });
    const big = new File([new Uint8Array(6 * 1024 * 1024)], "a.jpg", { type: "image/jpeg" });
    const mp4 = new File([new Uint8Array(10)], "v.mp4", { type: "video/mp4" });
    expect(validateCreativeFile(png, "image")).toBeNull();
    expect(validateCreativeFile(big, "image")).toMatch(/5 MB/);
    expect(validateCreativeFile(mp4, "image")).toMatch(/JPG/);
    expect(validateCreativeFile(mp4, "video")).toBeNull();
    expect(validateCreativeFile(null, "image")).toMatch(/Choose/);
    expect(validateCreativeFile(null, "text")).toBeNull();
    expect(validateThumbnail(big)).toMatch(/2 MB/);
  });

  it("validates the placement edit form", () => {
    const ok = { placement_name: "Footer", description: "", priority: "50", maximum_creatives: "", frequency_cap_daily: "1", cooldown_seconds: "86400" };
    expect(validatePlacementEdit(ok)).toEqual({});
    expect(validatePlacementEdit({ ...ok, placement_name: "", priority: "500", cooldown_seconds: "1.5" })).toEqual({
      placement_name: expect.any(String),
      priority: expect.any(String),
      cooldown_seconds: expect.any(String),
    });
  });
});
