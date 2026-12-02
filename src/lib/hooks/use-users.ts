"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { userApi, planApi, type User, type Plan } from "@/lib/api";
import { useDebounce } from "./use-debounce";

const STALE_TIME = 2 * 60 * 1000;
const CACHE_TIME = 5 * 60 * 1000;

export function useUsersList(params: {
  page?: number;
  limit?: number;
  role?: string;
  search?: string;
}) {
  const debouncedSearch = useDebounce(params.search, 300);
  
  const queryKey = ["users", "list", {
    page: params.page,
    limit: params.limit,
    role: params.role,
    search: debouncedSearch
  }];
  
  return useQuery({
    queryKey,
    queryFn: () => userApi.getAll({
      page: params.page,
      limit: params.limit,
      role: params.role === "all" ? undefined : params.role,
      q: debouncedSearch || undefined,
    }),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    placeholderData: (previousData) => previousData,
  });
}

export function useUsersNoPagination() {
  return useQuery({
    queryKey: ["users", "all", "no-pagination"],
    queryFn: () => userApi.getAllNoPagination(),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
  });
}

export function useUser(id: string) {
  return useQuery({
    queryKey: ["users", id],
    queryFn: () => userApi.getById(id),
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    enabled: !!id,
  });
}

export function useCreateUser() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (data: Partial<User> & { password: string }) => userApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
  });
}

export function useUpdateUser() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<User> }) => 
      userApi.update(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      queryClient.invalidateQueries({ queryKey: ["users", variables.id] });
    },
  });
}

export function useDeleteUser() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (id: string) => userApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
  });
}

export function useActivateUser() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (id: string) => userApi.activate(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
  });
}

export function useDeactivateUser() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (id: string) => userApi.deactivate(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
  });
}

export function useChangePassword() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { current_password?: string; password: string; password_confirmation: string } }) =>
      userApi.changePassword(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["users", variables.id] });
    },
  });
}

export function useSubscriptionPlans() {
  return useQuery({
    queryKey: ["subscription-plans"],
    queryFn: () => planApi.getSubscriptionPlans(),
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
  });
}
