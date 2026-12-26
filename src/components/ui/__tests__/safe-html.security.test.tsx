// @vitest-environment jsdom

import React from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { SafeHTML } from "@/components/ui/safe-html";

describe("SafeHTML security", () => {
  it("removes script elements and event-handler attributes", () => {
    const markup = renderToStaticMarkup(
      <SafeHTML html={'<p onclick="alert(1)">Hello</p><script>alert(2)</script>'} />,
    );

    expect(markup).toContain("Hello");
    expect(markup).not.toContain("onclick");
    expect(markup).not.toContain("<script");
  });

  it("rejects data URI links and strips target attributes", () => {
    const markup = renderToStaticMarkup(
      <SafeHTML html={'<a href="data:text/html,<script>alert(1)</script>" target="_blank">Open</a>'} />,
    );

    expect(markup).toContain("Open");
    expect(markup).not.toContain("data:text/html");
    expect(markup).not.toContain('target="_blank"');
  });

  it("preserves ordinary HTTPS links", () => {
    const markup = renderToStaticMarkup(
      <SafeHTML html={'<a href="https://example.com">Example</a>'} />,
    );

    expect(markup).toContain('href="https://example.com"');
  });
});
