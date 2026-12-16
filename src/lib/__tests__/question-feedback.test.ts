import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api";
import { buildListQuery, describeLoadError, typeLabel } from "@/lib/question-feedback";

describe("buildListQuery", () => {
  it("leaves out empty filters", () => {
    expect(buildListQuery({ status: "all", type: "all", search: "  ", page: 1 })).toBe("page=1&per_page=20");
  });
  it("maps status, type and search", () => {
    const q = new URLSearchParams(buildListQuery({ status: "pending", type: "typo", search: " ratio ", page: 2 }));
    expect(q.get("status")).toBe("pending");
    expect(q.get("type")).toBe("typo");
    expect(q.get("search")).toBe("ratio");
    expect(q.get("page")).toBe("2");
  });
  it("never asks for a page below 1", () => {
    expect(new URLSearchParams(buildListQuery({ status: "all", type: "all", search: "", page: 0 })).get("page")).toBe("1");
  });
});

describe("typeLabel", () => {
  it("names the known problem types", () => {
    expect(typeLabel("wrong_answer")).toBe("Wrong answer");
    expect(typeLabel("difficult")).toBe("Too difficult");
  });
  it("falls back to readable text", () => {
    expect(typeLabel("something_new")).toBe("something new");
  });
});

describe("describeLoadError", () => {
  it("explains a missing endpoint", () => {
    expect(describeLoadError(new ApiError("x", { status: 404 }), "exam feedback")).toMatch(/doesn't have the exam feedback endpoints yet/);
  });
  it("explains missing admin access", () => {
    expect(describeLoadError(new ApiError("x", { status: 403 }), "exam feedback")).toMatch(/admin access/);
  });
  it("asks to log in again when the session ended", () => {
    expect(describeLoadError(new Error("Authentication required. Please log in again."), "x")).toMatch(/Log in again/);
  });
  it("passes other messages through", () => {
    expect(describeLoadError(new Error("Network error"), "x")).toBe("Network error");
  });
});
