"use client";

import { useQuery, useMutation, useQueryClient, UseQueryOptions } from "@tanstack/react-query";
import { fetcher, postFetcher, putFetcher, deleteFetcher } from "../fetcher";

export function createQueryKey(endpoint: string, params?: Record<string, any>): string[] {
  if (!params) return [endpoint];
  const queryParams = Object.entries(params)
    .filter(([_, value]) => value !== undefined && value !== null)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
  return queryParams ? [`${endpoint}?${queryParams}`] : [endpoint];
}

interface PaginatedResponse<T> {
  data: T[];
  total: number;
  current_page: number;
  last_page: number;
  per_page: number;
}

export function useFetch<T>(
  endpoint: string,
  options?: any
) {
  return useQuery({
    queryKey: [endpoint],
    queryFn: () => fetcher<T>([endpoint]),
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    ...(options as any),
  });
}

export function usePaginatedFetch<T>(
  endpoint: string,
  page: number = 1,
  perPage: number = 10,
  options?: any
) {
  const queryKey = [endpoint, { page, per_page: perPage }];
  return useQuery({
    queryKey,
    queryFn: async () => {
      const data = await fetcher<PaginatedResponse<T>>(queryKey as string[]);
      return data;
    },
    staleTime: 2 * 60 * 1000,
    gcTime: 5 * 60 * 1000,
    ...(options as any),
  });
}

export function usePost<TData, TResponse>(
  endpoint: string,
  options?: any
) {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (data: TData) => postFetcher<TResponse>([endpoint], data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [endpoint] });
    },
    ...(options as any),
  });
}

export function usePut<TData, TResponse>(
  endpoint: string,
  options?: any
) {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (data: TData) => putFetcher<TResponse>([endpoint], data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [endpoint] });
    },
    ...(options as any),
  });
}

export function useDelete<TResponse>(
  endpoint: string,
  options?: any
) {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: () => deleteFetcher<TResponse>([endpoint]),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [endpoint] });
    },
    ...(options as any),
  });
}

export function usePrefetch<T>(
  endpoint: string,
  options?: any
) {
  const queryClient = useQueryClient();
  
  return {
    prefetch: () => {
      queryClient.prefetchQuery({
        queryKey: [endpoint],
        queryFn: () => fetcher<T>([endpoint]),
        staleTime: 5 * 60 * 1000,
        ...(options as any),
      });
    },
  };
}
