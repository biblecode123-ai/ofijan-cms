"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactNode, useState } from "react";

interface QueryProviderProps {
  children: ReactNode;
}

/**
 * QueryProvider - React Query provider wrapper for caching and data management
 * 
 * Features:
 * - Automatic caching of API responses
 * - Request deduplication
 * - Background refetching
 * - Stale-while-revalidate pattern
 */
export function QueryProvider({ children }: QueryProviderProps) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Time in milliseconds before cached data becomes stale
            staleTime: 5 * 60 * 1000, // 5 minutes - balance between freshness and caching
            
            // Time in milliseconds that unused/inactive cache data remains
            gcTime: 10 * 60 * 1000, // 10 minutes (formerly cacheTime)
            
            // Number of retry attempts when query fails
            retry: 2,
            
            // Delay between retries
            retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
            
            // Don't refetch on window focus for better UX in admin panels
            refetchOnWindowFocus: false,
            
            // Don't refetch on reconnect automatically
            refetchOnReconnect: false,
            
            // Keep previous data while fetching new data (smooth transitions)
            placeholderData: (previousData: unknown) => previousData,
          },
          mutations: {
            // Retry mutations once on failure
            retry: 1,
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

export default QueryProvider;
