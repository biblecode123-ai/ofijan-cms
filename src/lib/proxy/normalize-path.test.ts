import { describe, it, expect } from "vitest";
import { normalizeProxyPath, cleanProxyPath } from "./normalize-path";

// ============================================================================
// normalizeProxyPath
// ============================================================================

describe("normalizeProxyPath", () => {
  // ── Standard /v1/… paths (most common case from frontend) ──
  describe("standard /v1/… paths", () => {
    it("strips /v1/ prefix from a deep path", () => {
      expect(normalizeProxyPath("/v1/admin/bi/dashboard/all")).toBe(
        "/admin/bi/dashboard/all"
      );
    });

    it("strips /v1/ prefix from a shallow path", () => {
      expect(normalizeProxyPath("/v1/colleges")).toBe("/colleges");
    });

    it("strips /v1/ prefix from /v1/users?page=1 (query stripped upstream)", () => {
      expect(normalizeProxyPath("/v1/users")).toBe("/users");
    });

    it("strips /v1/ prefix from /v1/feedback", () => {
      expect(normalizeProxyPath("/v1/feedback")).toBe("/feedback");
    });
  });

  // ── Paths without /v1 prefix (should stay unchanged) ──
  describe("paths without /v1 prefix", () => {
    it("returns / path unchanged", () => {
      expect(normalizeProxyPath("/")).toBe("/");
    });

    it("returns /admin unchanged", () => {
      expect(normalizeProxyPath("/admin")).toBe("/admin");
    });

    it("returns /admin/bi/dashboard/all unchanged", () => {
      expect(normalizeProxyPath("/admin/bi/dashboard/all")).toBe(
        "/admin/bi/dashboard/all"
      );
    });

    it("returns /exam-questions/batch unchanged", () => {
      expect(normalizeProxyPath("/exam-questions/batch")).toBe(
        "/exam-questions/batch"
      );
    });

    it("returns /users unchanged", () => {
      expect(normalizeProxyPath("/users")).toBe("/users");
    });
  });

  // ── Edge cases ──
  describe("edge cases", () => {
    it("handles empty string", () => {
      expect(normalizeProxyPath("")).toBe("");
    });

    it("handles just /v1 with nothing after", () => {
      // The regex /^\/v1\// requires trailing slash, so /v1 alone doesn't match
      expect(normalizeProxyPath("/v1")).toBe("/v1");
    });

    it("handles /v1/ with nothing else", () => {
      expect(normalizeProxyPath("/v1/")).toBe("/");
    });

    it("handles path with trailing slash", () => {
      expect(normalizeProxyPath("/v1/admin/bi/dashboard/all/")).toBe(
        "/admin/bi/dashboard/all/"
      );
    });

    it("handles single-segment path without v1", () => {
      expect(normalizeProxyPath("/health")).toBe("/health");
    });
  });

  // ── Idempotency (applying twice should produce same result) ──
  describe("idempotency", () => {
    it("is idempotent for /v1/… paths", () => {
      const once = normalizeProxyPath("/v1/admin/bi/dashboard/all");
      const twice = normalizeProxyPath(once);
      expect(twice).toBe(once);
      expect(twice).toBe("/admin/bi/dashboard/all");
    });

    it("is idempotent for paths without /v1", () => {
      const once = normalizeProxyPath("/admin/feedback");
      const twice = normalizeProxyPath(once);
      expect(twice).toBe(once);
      expect(twice).toBe("/admin/feedback");
    });

    it("is idempotent for empty string", () => {
      const once = normalizeProxyPath("");
      const twice = normalizeProxyPath(once);
      expect(twice).toBe(once);
      expect(twice).toBe("");
    });
  });
});

// ============================================================================
// cleanProxyPath
// ============================================================================

describe("cleanProxyPath", () => {
  it("strips ALL slashes (leading, trailing, internal) to produce flat key", () => {
    // The proxy uses this as a fallback lookup key — it joins all segments
    // into a flat string. This matches the behavior of /\/+/g which replaces
    // ALL single and consecutive slashes with nothing.
    expect(cleanProxyPath("/admin/bi/dashboard/all")).toBe(
      "adminbidashboardall"
    );
  });

  it("strips all slashes from double-leading-slash path (old bug output)", () => {
    // This is what the OLD broken regex produced:
    // "/v1/admin/..." → "//admin/..." (double slash)
    // cleanProxyPath strips ALL slashes, not just leading ones
    expect(cleanProxyPath("//admin/bi/dashboard/all")).toBe(
      "adminbidashboardall"
    );
  });

  it("handles triple leading slash", () => {
    expect(cleanProxyPath("///admin/feedback")).toBe("adminfeedback");
  });

  it("handles consecutive slashes in the middle", () => {
    expect(cleanProxyPath("/admin//feedback")).toBe("adminfeedback");
  });

  it("handles a path with no slashes", () => {
    expect(cleanProxyPath("admin")).toBe("admin");
  });

  it("handles empty string", () => {
    expect(cleanProxyPath("")).toBe("");
  });

  it("handles just /", () => {
    expect(cleanProxyPath("/")).toBe("");
  });
});

// ============================================================================
// Integration: simulate the full proxy path-assembly pipeline
// ============================================================================

describe("full pipeline (path segments → fullPath → normalizedPath)", () => {
  // Simulates what proxyRequest does at the top:
  //   const pathString = path.join("/");
  //   const fullPath = `/${pathString}`;
  //   const normalizedPath = normalizeProxyPath(fullPath);
  function simulate(pathSegments: string[]): {
    fullPath: string;
    normalizedPath: string;
  } {
    const pathString = pathSegments.join("/");
    const fullPath = `/${pathString}`;
    const normalizedPath = normalizeProxyPath(fullPath);
    return { fullPath, normalizedPath };
  }

  it("handles typical dashboard request: [v1,admin,bi,dashboard,all]", () => {
    const { fullPath, normalizedPath } = simulate([
      "v1",
      "admin",
      "bi",
      "dashboard",
      "all",
    ]);
    expect(fullPath).toBe("/v1/admin/bi/dashboard/all");
    expect(normalizedPath).toBe("/admin/bi/dashboard/all");
    // This is the key assertion — this path MUST match EMPTY_DATA_ROUTES
    // and GRACEFUL_FALLBACKS which both use "/admin/bi/dashboard/all"
  });

  it("handles colleges request: [v1,colleges]", () => {
    const { fullPath, normalizedPath } = simulate(["v1", "colleges"]);
    expect(fullPath).toBe("/v1/colleges");
    expect(normalizedPath).toBe("/colleges");
  });

  it("handles exam-questions batch: [v1,exam-questions,batch]", () => {
    const { fullPath, normalizedPath } = simulate([
      "v1",
      "exam-questions",
      "batch",
    ]);
    expect(fullPath).toBe("/v1/exam-questions/batch");
    expect(normalizedPath).toBe("/exam-questions/batch");
  });

  it("handles admin feedback: [v1,admin,feedback]", () => {
    const { fullPath, normalizedPath } = simulate(["v1", "admin", "feedback"]);
    expect(fullPath).toBe("/v1/admin/feedback");
    expect(normalizedPath).toBe("/admin/feedback");
  });

  it("handles root-ish path: [health]", () => {
    const { fullPath, normalizedPath } = simulate(["health"]);
    expect(fullPath).toBe("/health");
    expect(normalizedPath).toBe("/health");
  });

  it("handles single element [v1] (no path after v1)", () => {
    // This is unusual — /api/v1 with no further path — but should not crash
    const { fullPath, normalizedPath } = simulate(["v1"]);
    expect(fullPath).toBe("/v1");
    // /^\/v1\// requires the trailing slash, so /v1 alone doesn't match
    expect(normalizedPath).toBe("/v1");
  });
});
