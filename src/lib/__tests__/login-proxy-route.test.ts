import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/login/route";

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function jsonResponse(status: number, body: any) {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: "",
    headers: { get: () => null },
    json: async () => body,
    text: async () => JSON.stringify(body),
  };
}

function loginRequest(email = "admin@ofijan.com") {
  return new NextRequest("http://localhost:3000/api/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "secret-password" }),
  });
}

const calledUrls = () => fetchMock.mock.calls.map((call) => String(call[0]));

describe("Login proxy route (/api/login)", () => {
  it("authenticates staff accounts through the CMS backend route, not the exam portal route", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, {
        success: true,
        user: { id: 1, name: "Admin", email: "admin@ofijan.com", role: "Admin", role_slug: "admin" },
        token: "token-abc",
        token_type: "Bearer",
        must_change_password: false,
      })
    );

    const res = await POST(loginRequest());
    expect(res.status).toBe(200);

    // The exam portal's /api/v1/login refuses privileged roles (403), so the
    // CMS must not authenticate against it.
    expect(calledUrls()).toHaveLength(1);
    expect(calledUrls()[0]).toMatch(/\/api\/login$/);
    expect(calledUrls()[0]).not.toMatch(/\/api\/v1\/login$/);
  });

  it("normalizes the flat backend body into the data envelope", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, {
        success: true,
        user: { id: 1, name: "Teacher", email: "teacher@ofijan.com", role: "Teacher", role_slug: "teacher" },
        token: "token-abc",
        token_type: "Bearer",
        must_change_password: false,
      })
    );

    const res = await POST(loginRequest("teacher@ofijan.com"));
    const json = await res.json();

    expect(json.success).toBe(true);
    expect(json.data.token).toBe("token-abc");
    expect(json.data.user.role_slug).toBe("teacher");
  });

  it("copies must_change_password into the user payload", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, {
        success: true,
        user: { id: 7, name: "Encoder", email: "encoder@ofijan.com", role: "Encoder", role_slug: "encoder" },
        token: "token-abc",
        token_type: "Bearer",
        must_change_password: true,
      })
    );

    const res = await POST(loginRequest("encoder@ofijan.com"));
    const json = await res.json();

    expect(json.data.must_change_password).toBe(true);
    expect(json.data.user.must_change_password).toBe(true);
  });

  it("falls back to the versioned route when the unversioned one is not deployed", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(404, { message: "Not found" }));
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, {
        success: true,
        message: "Login successful",
        data: {
          user: { id: 4, name: "Student", email: "student@ofijan.com", role: "Student", role_slug: "student" },
          token: "token-xyz",
          token_type: "Bearer",
        },
      })
    );

    const res = await POST(loginRequest("student@ofijan.com"));
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.data.token).toBe("token-xyz");

    const urls = calledUrls();
    expect(urls).toHaveLength(2);
    expect(urls[0]).toMatch(/\/api\/login$/);
    expect(urls[1]).toMatch(/\/api\/v1\/login$/);
  });

  it("passes a rejected staff account through with the backend message", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(403, {
        success: false,
        message: "The online examination portal is available to student accounts only.",
      })
    );

    const res = await POST(loginRequest());
    expect(res.status).toBe(403);

    const json = await res.json();
    expect(json.success).toBe(false);
    expect(json.message).toContain("student accounts only");

    // A 403 is a real answer — it must not trigger the fallback route.
    expect(calledUrls()).toHaveLength(1);
  });

  it("returns 401 with the backend message for invalid credentials", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(401, { success: false, message: "Invalid login credentials" })
    );

    const res = await POST(loginRequest());
    expect(res.status).toBe(401);

    const json = await res.json();
    expect(json.error).toBe("Authentication failed");
    expect(json.message).toBe("Invalid login credentials");
  });
});
