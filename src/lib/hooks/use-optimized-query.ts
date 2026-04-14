"use client";

import { useQuery, useMutation, useQueryClient, UseQueryOptions } from "@tanstack/react-query";
import { fetcher, postFetcher, putFetcher, deleteFetcher } from "./fetcher";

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
  options?: Omit<UseQueryOptions<T, Error, T, string[]>, "queryKey" | "queryFn">
) {
  return useQuery<T, Error>({
    queryKey: [endpoint],
    queryFn: () => fetcher<T>([endpoint]),
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    ...options,
  });
}

export function usePaginatedFetch<T>(
  endpoint: string,
  page: number = 1,
  perPage: number = 10,
  options?: Omit<UseQueryOptions<PaginatedResponse<T>, Error, string[], string[]>, "queryKey" | "queryFn">
) {
  const queryKey = [endpoint, { page, per_page: perPage }];
  return useQuery<PaginatedResponse<T>, Error>({
    queryKey,
    queryFn: async () => {
      const data = await fetcher<PaginatedResponse<T>>(queryKey);
      return data;
    },
    staleTime: 2 * 60 * 1000,
    gcTime: 5 * 60 * 1000,
    ...options,
  });
}

export function usePost<TData, TResponse>(
  endpoint: string,
  options?: Omit<UseQueryOptions<TResponse, Error, TResponse, string[]>, "queryKey" | "queryFn">
) {
  const queryClient = useQueryClient();
  
  return useMutation<TResponse, Error, TData>({
    mutationFn: (data) => postFetcher<TResponse>([endpoint], data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [endpoint] });
    },
    ...options,
  });
}

export function usePut<TData, TResponse>(
  endpoint: string,
  options?: Omit<UseQueryOptions<TResponse, Error, TResponse, string[]>, "queryKey" | "queryFn">
) {
  const queryClient = useQueryClient();
  
  return useMutation<TResponse, Error, TData>({
    mutationFn: (data) => putFetcher<TResponse>([endpoint], data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [endpoint] });
    },
    ...options,
  });
}

export function useDelete<TResponse>(
  endpoint: string,
  options?: Omit<UseQueryOptions<TResponse, Error, TResponse, string[]>, "queryKey" | "queryFn">
) {
  const queryClient = useQueryClient();
  
  return useMutation<TResponse, Error, void>({
    mutationFn: () => deleteFetcher<TResponse>([endpoint]),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [endpoint] });
    },
    ...options,
  });
}

export function usePrefetch<T>(
  endpoint: string,
  options?: Omit<UseQueryOptions<T, Error, T, string[]>, "queryKey" | "queryFn">
) {
  const queryClient = useQueryClient();
  
  return {
    prefetch: () => {
      queryClient.prefetchQuery<T, Error>({
        queryKey: [endpoint],
        queryFn: () => fetcher<T>([endpoint]),
        staleTime: 5 * 60 * 1000,
        ...options,
      });
    },
  };
}
