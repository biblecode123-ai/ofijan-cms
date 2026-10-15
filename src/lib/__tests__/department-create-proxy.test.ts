// Regression tests for the API proxy's handling of department creation.
//
// The backend answers POST /departments with 204 No Content. The proxy used
// to require a JSON body for every 2xx, so it converted that successful
// create into a 502 — the client then retried three endpoint shapes and
// finally toasted "All department creation endpoints failed". The proxy must
// forward an empty success instead, while still failing real errors.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/[...path]/route";

const ROUTE_PARAMS = { params: Promise.resolve({ path: ["v1", "departments"] }) };

function backendResponse(status: number, contentType: string | null, body: string) {
  const headers = new Headers();
  if (contentType) headers.set("content-type", contentType);
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText:
      status === 204 ? "No Content" : status === 404 ? "Not Found" : status === 201 ? "Created" : "OK",
    headers,
    text: async () => body,
    json: async () => JSON.parse(body),
  };
}

function createRequest() {
  return new NextRequest("http://localhost:3000/api/v1/departments", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "Computer Science", college_id: 1 }),
  });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("POST /api/v1/departments (proxy)", () => {
  it("forwards a 204 No Content success instead of turning it into a 502", async () => {
    fetchMock.mockResolvedValue(backendResponse(204, null, ""));

    const res = await POST(createRequest(), ROUTE_PARAMS);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://2019api.ofijan.com/api/v1/departments");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ name: "Computer Science", college_id: 1 });
    expect(res.status).toBe(204);
  });

  it("forwards a 204 even when the backend labels it application/json", async () => {
    // Some servers send the JSON content-type with an empty 204 body; parsing
    // that used to throw and surface as a 502.
    fetchMock.mockResolvedValue(backendResponse(204, "application/json", ""));

    const res = await POST(createRequest(), ROUTE_PARAMS);

    expect(res.status).toBe(204);
  });

  it("passes a normal 201 Created through with its body", async () => {
    fetchMock.mockResolvedValue(
      backendResponse(201, "application/json", JSON.stringify({ data: { id: 9, name: "CS" } }))
    );

    const res = await POST(createRequest(), ROUTE_PARAMS);
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body).toEqual({ data: { id: 9, name: "CS" } });
  });

  it("still surfaces a real backend error (404) instead of masking it", async () => {
    fetchMock.mockResolvedValue(
      backendResponse(
        404,
        "application/json",
        JSON.stringify({ message: "Department store route does not exist." })
      )
    );

    const res = await POST(createRequest(), ROUTE_PARAMS);
    const body = await res.json();

    expect(res.status).toBe(404);
    expect(body.status).toBe(404);
    expect(body.message).toContain("does not exist");
  });

  it("still rejects a 200 HTML page (missing endpoint) with 502", async () => {
    fetchMock.mockResolvedValue(backendResponse(200, "text/html", "<html><body>hi</body></html>"));

    const res = await POST(createRequest(), ROUTE_PARAMS);
    const body = await res.json();

    expect(res.status).toBe(502);
    expect(body.error).toBe("Invalid response from backend");
  });
});
