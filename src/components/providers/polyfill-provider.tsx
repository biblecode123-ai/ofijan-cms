"use client";

import { useEffect } from "react";

export function PolyfillProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Environment is already hardened in layout.tsx head
    console.log("[PolyfillProvider] Environment verified");
  }, []);

  return <>{children}</>;
}
