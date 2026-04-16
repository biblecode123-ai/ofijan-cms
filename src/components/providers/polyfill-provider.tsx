"use client";

import { useEffect } from "react";

export function PolyfillProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Polyfill for matchMedia and addListener/removeListener
    // This fixes "TypeError: Cannot read properties of undefined (reading 'addListener')"
    // commonly caused by older versions of libraries like Recharts or Sonner.
    if (typeof window !== "undefined") {
      const originalMatchMedia = window.matchMedia;
      
      // Always replace window.matchMedia with our safe wrapper
      window.matchMedia = (query: string) => {
        try {
          const mql = originalMatchMedia ? originalMatchMedia.call(window, query) : null;
          
          // If mql is null/undefined, return a complete mock
          if (!mql) {
            return {
              matches: false,
              media: query,
              onchange: null,
              addListener: () => {},
              removeListener: () => {},
              addEventListener: () => {},
              removeEventListener: () => {},
              dispatchEvent: () => false,
            } as MediaQueryList;
          }
          
          // Ensure addListener/removeListener exist (deprecated but still used)
          if (!mql.addListener) {
            // @ts-ignore - Adding deprecated methods for compatibility
            mql.addListener = (cb: (ev: MediaQueryListEvent) => any) => 
              mql.addEventListener ? mql.addEventListener("change", cb) : undefined;
          }
          if (!mql.removeListener) {
            // @ts-ignore
            mql.removeListener = (cb: (ev: MediaQueryListEvent) => any) => 
              mql.removeEventListener ? mql.removeEventListener("change", cb) : undefined;
          }
          
          return mql;
        } catch (err) {
          // Return safe fallback on any error
          return {
            matches: false,
            media: query,
            onchange: null,
            addListener: () => {},
            removeListener: () => {},
            addEventListener: () => {},
            removeEventListener: () => {},
            dispatchEvent: () => false,
          } as MediaQueryList;
        }
      };
    }
  }, []);

  return <>{children}</>;
}
