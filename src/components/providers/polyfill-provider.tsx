"use client";

import { useEffect } from "react";

export function PolyfillProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Polyfill for matchMedia and addListener/removeListener
    // This fixes "TypeError: Cannot read properties of undefined (reading 'addListener')"
    // commonly caused by older versions of libraries like Recharts or Sonner.
    if (typeof window !== "undefined") {
      const originalMatchMedia = window.matchMedia;
      
      if (originalMatchMedia) {
        window.matchMedia = (query) => {
          const mql = originalMatchMedia(query);
          if (mql && !mql.addListener) {
            // @ts-ignore - Adding deprecated methods for compatibility
            mql.addListener = (cb: (ev: MediaQueryListEvent) => any) => mql.addEventListener("change", cb);
            // @ts-ignore
            mql.removeListener = (cb: (ev: MediaQueryListEvent) => any) => mql.removeEventListener("change", cb);
          }
          return mql;
        };
      } else {
        // Fallback for environments completely missing matchMedia
        // @ts-ignore
        window.matchMedia = (query) => ({
          matches: false,
          media: query,
          onchange: null,
          addListener: () => {},
          removeListener: () => {},
          addEventListener: () => {},
          removeEventListener: () => {},
          dispatchEvent: () => false,
        });
      }
    }
  }, []);

  return <>{children}</>;
}
