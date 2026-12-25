import { describe, expect, it, vi } from "vitest";
import { resolveBackendRole } from "./backend-role";

describe("resolveBackendRole", () => {
  it("resolves the authenticated Laravel admin role for a Sanctum token", async () => {
    const fetcher = vi.fn(async () => new Response(
      JSON.stringify({ data: { id: 9, role_slug: "admin" } }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    )) as unknown as typeof fetch;

    await expect(resolveBackendRole(
      "Bearer sanctum-token-value",
      "https://2019api.ofijan.com/",
      fetcher,
    )).resolves.toEqual({ status: "ok", role: "admin" });

    expect(fetcher).toHaveBeenCalledWith(
      "https://2019api.ofijan.com/api/v1/user",
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({ Authorization: "Bearer sanctum-token-value" }),
        cache: "no-store",
      }),
    );
  });

  it("rejects an unauthenticated token", async () => {
    const fetcher = vi.fn(async () => new Response("", { status: 401 })) as unknown as typeof fetch;

    await expect(resolveBackendRole("expired-token", "https://api.example.com", fetcher))
      .resolves.toEqual({ status: "unauthenticated" });
  });

  it("returns the verified non-admin role so the caller can deny access", async () => {
    const fetcher = vi.fn(async () => new Response(
      JSON.stringify({ data: { role_slug: "teacher" } }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    )) as unknown as typeof fetch;

    await expect(resolveBackendRole("student-or-teacher-token", "https://api.example.com", fetcher))
      .resolves.toEqual({ status: "ok", role: "teacher" });
  });

  it("fails closed when the backend cannot verify the token", async () => {
    const fetcher = vi.fn(async () => { throw new Error("network unavailable"); }) as unknown as typeof fetch;

    await expect(resolveBackendRole("some-token", "https://api.example.com", fetcher))
      .resolves.toEqual({ status: "unavailable" });
  });
});
