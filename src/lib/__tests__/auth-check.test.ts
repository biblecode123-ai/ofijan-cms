// @vitest-environment jsdom

import { describe, it, expect } from "vitest";
import { getRedirectPath, hasAccessToRoute } from "@/lib/auth-check";
import { getRobustRoleSlug } from "@/lib/utils";

describe("getRobustRoleSlug", () => {
  it("resolves string roles correctly", () => {
    expect(getRobustRoleSlug({ role: "admin" })).toBe("admin");
    expect(getRobustRoleSlug({ role: "Administrator" })).toBe("admin");
    expect(getRobustRoleSlug({ role: "superadmin" })).toBe("admin");
    expect(getRobustRoleSlug({ role: "Super Admin" })).toBe("admin");
    expect(getRobustRoleSlug({ role: "teacher" })).toBe("teacher");
    expect(getRobustRoleSlug({ role: "faculty" })).toBe("teacher");
    expect(getRobustRoleSlug({ role: "encoder" })).toBe("encoder");
    expect(getRobustRoleSlug({ role: "staff" })).toBe("encoder");
    expect(getRobustRoleSlug({ role: "student" })).toBe("student");
    expect(getRobustRoleSlug({ role: "promoter" })).toBe("promoter");
  });

  it("resolves object roles correctly", () => {
    expect(getRobustRoleSlug({ role: { name: "Admin" } })).toBe("admin");
    expect(getRobustRoleSlug({ role: { slug: "encoder" } })).toBe("encoder");
    expect(getRobustRoleSlug({ role: { id: 1 } })).toBe("admin");
    expect(getRobustRoleSlug({ role: { id: 4 } })).toBe("student");
  });

  it("resolves numeric role_id fields correctly", () => {
    expect(getRobustRoleSlug({ role_id: 1 })).toBe("admin");
    expect(getRobustRoleSlug({ role_id: 2 })).toBe("teacher");
    expect(getRobustRoleSlug({ role_id: 3 })).toBe("encoder");
    expect(getRobustRoleSlug({ role_id: 4 })).toBe("student");
    expect(getRobustRoleSlug({ role_id: 5 })).toBe("promoter");
    expect(getRobustRoleSlug({ roleId: 1 })).toBe("admin");
  });

  it("returns fallback 'user' when null or empty", () => {
    expect(getRobustRoleSlug(null)).toBe("user");
    expect(getRobustRoleSlug({})).toBe("user");
  });
});

describe("getRedirectPath", () => {
  it("returns appropriate dashboard paths for standard roles", () => {
    expect(getRedirectPath("admin")).toBe("/admin/dashboard");
    expect(getRedirectPath("encoder")).toBe("/encoder/dashboard");
    expect(getRedirectPath("teacher")).toBe("/teacher/dashboard");
    expect(getRedirectPath("student")).toBe("/student/dashboard");
    expect(getRedirectPath("promoter")).toBe("/promoter/dashboard");
  });

  it("handles role aliases", () => {
    expect(getRedirectPath("administrator")).toBe("/admin/dashboard");
    expect(getRedirectPath("superadmin")).toBe("/admin/dashboard");
    expect(getRedirectPath("faculty")).toBe("/teacher/dashboard");
    expect(getRedirectPath("staff")).toBe("/encoder/dashboard");
  });

  it("defaults to student dashboard for unknown or missing roles instead of /login", () => {
    expect(getRedirectPath(undefined)).toBe("/student/dashboard");
    expect(getRedirectPath("")).toBe("/student/dashboard");
    expect(getRedirectPath("unknown_role")).toBe("/student/dashboard");
  });
});

describe("hasAccessToRoute", () => {
  it("allows admin access to all routes", () => {
    expect(hasAccessToRoute("admin", "/admin/dashboard")).toBe(true);
    expect(hasAccessToRoute("admin", "/encoder/dashboard")).toBe(true);
    expect(hasAccessToRoute("admin", "/student/dashboard")).toBe(true);
    expect(hasAccessToRoute("administrator", "/admin/dashboard")).toBe(true);
  });

  it("restricts role specific routes for non-admins", () => {
    expect(hasAccessToRoute("student", "/admin/dashboard")).toBe(false);
    expect(hasAccessToRoute("teacher", "/admin/dashboard")).toBe(false);
    expect(hasAccessToRoute("encoder", "/admin/dashboard")).toBe(false);
    expect(hasAccessToRoute("student", "/student/dashboard")).toBe(true);
    expect(hasAccessToRoute("teacher", "/teacher/dashboard")).toBe(true);
    expect(hasAccessToRoute("encoder", "/encoder/dashboard")).toBe(true);
    expect(hasAccessToRoute("promoter", "/promoter/dashboard")).toBe(true);
  });
});
