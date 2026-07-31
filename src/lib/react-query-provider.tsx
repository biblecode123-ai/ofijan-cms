"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactNode, useState } from "react";

interface ReactQueryProviderProps {
  children: ReactNode;
}

export function ReactQueryProvider({ children }: ReactQueryProviderProps) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Deduplicate requests within this time window (default: 5 seconds)
            // Prevents duplicate API calls for the same data
            staleTime: 5 * 1000, // 5 seconds - data is considered fresh for 5 seconds
            
            // Refetch data when window regains focus
            refetchOnWindowFocus: true,
            
            // Refetch data when network reconnects
            refetchOnReconnect: true,
            
            // Retry failed requests once. Many endpoints in this app return
            // 403/404/500 BY DESIGN (BI endpoints fall back to real endpoints),
            // so the old retry: 3 with backoff turned every failing query into
            // ~7s of dead time (1s+2s+4s) — the admin dashboard fired 13+
            // such queries, which is why it felt very slow.
            retry: 1,
            
            // Retry delay with exponential backoff
            retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10000),
            
            // Cache time - how long to keep unused data in cache (default: 5 minutes)
            gcTime: 5 * 60 * 1000, // 5 minutes
            
            // Refetch on mount if data is stale
            refetchOnMount: true,
          },
          mutations: {
            // Retry failed mutations
            retry: 1,
            
            // Retry delay for mutations
            retryDelay: 1000,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
}
