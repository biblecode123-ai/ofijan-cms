"use client";

import React, { useEffect } from "react";

const suppressedWarnings = [
  "must have a valid `as` value",
  "does not conform to the required format",
];

export function PolyfillProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (process.env.NODE_ENV !== "development") return;

    const originalWarn = console.warn.bind(console);
    console.warn = (...args) => {
      const message = typeof args[0] === "string" ? args[0] : "";
      if (suppressedWarnings.some((s) => message.includes(s))) {
        return;
      }
      originalWarn(...args);
    };

    return () => {
      console.warn = originalWarn;
    };
  }, []);

  return <>{children}</>;
}
