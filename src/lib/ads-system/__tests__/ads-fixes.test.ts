import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { formatDate, parseDateValue } from "../format";
import { eligibleMessage } from "@/components/ads/campaign-wizard";
import { previewPlacements } from "@/components/ads/creatives-manager";
import type { Placement } from "../types";

// Run the date checks west of UTC, where reading "YYYY-MM-DD" as UTC midnight
// shows the previous day.
const originalTz = process.env.TZ;
beforeAll(() => {
  process.env.TZ = "America/Los_Angeles";
});
afterAll(() => {
  process.env.TZ = originalTz;
});

describe("date-only values", () => {
  it("shows the same calendar day west of UTC", () => {
    expect(formatDate("2026-12-21")).toBe("Dec 21, 2026");
    expect(formatDate("2027-03-01")).toBe("Mar 1, 2027");
  });

  it("parses date-only values as local midnight", () => {
    const d = parseDateValue("2026-12-21")!;
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 11, 21, 0]);
  });

  it("keeps the offset of full timestamps", () => {
    expect(parseDateValue("2026-12-21T14:00:00+00:00")!.toISOString()).toBe("2026-12-21T14:00:00.000Z");
    expect(formatDate("2026-12-21T14:00:00Z", "yyyy-MM-dd HH:mm")).toBe("2026-12-21 06:00");
  });

  it("returns a dash for empty or invalid values", () => {
    expect(formatDate(null)).toBe("—");
    expect(formatDate("")).toBe("—");
    expect(formatDate("not a date")).toBe("—");
    expect(parseDateValue("2026-13-45x")).toBeNull();
  });
});

describe("eligibility headline", () => {
  it("matches the campaign status", () => {
    expect(eligibleMessage("running")).toMatch(/^Running/);
    expect(eligibleMessage("scheduled")).toMatch(/scheduled time/);
    expect(eligibleMessage("paused")).toMatch(/Resume/);
    expect(eligibleMessage("approved")).toMatch(/Activate/);
    expect(eligibleMessage("draft")).toBe("Ready to run once approved and activated.");
    expect(eligibleMessage(undefined)).toBe("Ready to run once approved and activated.");
  });
});

describe("creative preview channels", () => {
  const placement = (key: string, channels: string[]) =>
    ({ placement_key: key, placement_name: key, supported_channels: channels, aspect_ratio: "8:1" }) as unknown as Placement;
  const placements = [placement("homepage_top", ["website"]), placement("exit_exam_banner", ["website", "android"])];

  it("previews only the channels the campaign runs on", () => {
    const web = previewPlacements(
      { placements: [{ placement_key: "homepage_top", channel: "website" }] } as never,
      placements,
    );
    expect(web.channels).toEqual(["website"]);
    expect(web.website?.placement_key).toBe("homepage_top");
    expect(web.android).toBeNull();

    const both = previewPlacements(
      {
        placements: [
          { placement_key: "homepage_top", channel: "website" },
          { placement_key: "exit_exam_banner", channel: "android" },
        ],
      } as never,
      placements,
    );
    expect(both.channels.sort()).toEqual(["android", "website"]);
  });

  it("previews both when the campaign has no placements yet", () => {
    expect(previewPlacements(null, placements).channels).toEqual([]);
  });
});
