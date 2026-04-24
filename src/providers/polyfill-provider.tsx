"use client";

import React from "react";

export function PolyfillProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
