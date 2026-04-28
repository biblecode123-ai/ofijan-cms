// Optimized hook for paginated data fetching with caching
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { apiCache, debounce } from "@/lib/cache";

interface PaginationParams {
  page?: number;
  per_page?: number;
  search?: string;
  sort_by?: string;
  sort_order?: "asc" | "desc";
  [key: string]: any;
}

interface PaginatedResponse<T> {
  data: T[];
  meta?: {
    current_page?: number;
    last_page?: number;
    total?: number;
    per_page?: number;
  };
  total?: number;
  current_page?: number;
  last_page?: number;
}

interface UsePaginatedDataOptions<T> {
  endpoint: string;
  fetcher: (params: PaginationParams) => Promise<PaginatedResponse<T>>;
  initialPage?: number;
  initialPageSize?: number;
  debounceMs?: number;
  cacheTTL?: number;
  enabled?: boolean;
}

interface UsePaginatedDataResult<T> {
  data: T[];
  isLoading: boolean;
  isFetching: boolean;
  error: Error | null;
  pagination: {
    currentPage: number;
    totalPages: number;
    totalItems: number;
    pageSize: number;
  };
  setPage: (page: number) => void;
  setPageSize: (size: number) => void;
  setSearch: (search: string) => void;
  setSort: (sortBy: string, sortOrder: "asc" | "desc") => void;
  setFilters: (filters: Record<string, any>) => void;
  refetch: () => Promise<void>;
  refresh: () => void;
}

export function usePaginatedData<T>({
  endpoint,
  fetcher,
  initialPage = 1,
  initialPageSize = 10,
  debounceMs = 300,
  cacheTTL = 60000,
  enabled = true,
}: UsePaginatedDataOptions<T>): UsePaginatedDataResult<T> {
  const [data, setData] = useState<T[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [search, setSearchState] = useState("");
  const [sortBy, setSortBy] = useState<string | undefined>(undefined);
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [filters, setFiltersState] = useState<Record<string, any>>({});
  
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  
  const isMounted = useRef(true);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Build cache key from current params
  const cacheKey = useMemo(() => {
    return JSON.stringify({
      endpoint,
      page: currentPage,
      per_page: pageSize,
      search,
      sort_by: sortBy,
      sort_order: sortOrder,
      ...filters,
    });
  }, [endpoint, currentPage, pageSize, search, sortBy, sortOrder, filters]);

  const fetchData = useCallback(async () => {
    if (!enabled) return;

    // Cancel previous request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();

    setIsFetching(true);
    if (data.length === 0) {
      setIsLoading(true);
    }
    setError(null);

    const params: PaginationParams = {
      page: currentPage,
      per_page: pageSize,
      ...(search && { search }),
      ...(sortBy && { sort_by: sortBy, sort_order: sortOrder }),
      ...filters,
    };

    // Check cache
    const cached = apiCache.get<PaginatedResponse<T>>(endpoint, params);
    if (cached && isMounted.current) {
      setData(cached.data || []);
      setTotalItems(cached.meta?.total || cached.total || 0);
      setTotalPages(cached.meta?.last_page || cached.last_page || 1);
      setIsLoading(false);
      setIsFetching(false);
      return;
    }

    try {
      const response = await fetcher(params);
      
      if (isMounted.current) {
        setData(response.data || []);
        setTotalItems(response.meta?.total || response.total || 0);
        setTotalPages(response.meta?.last_page || response.last_page || 1);
        
        // Cache the response
        apiCache.set(endpoint, response, params, cacheTTL);
      }
    } catch (err) {
      if (isMounted.current && !(err instanceof DOMException && err.name === "AbortError")) {
        const error = err instanceof Error ? err : new Error(String(err));
        setError(error);
      }
    } finally {
      if (isMounted.current) {
        setIsLoading(false);
        setIsFetching(false);
      }
    }
  }, [endpoint, fetcher, currentPage, pageSize, search, sortBy, sortOrder, filters, enabled, cacheTTL, data.length]);

  // Debounced search
  const debouncedFetch = useMemo(
    () => debounce(fetchData, debounceMs),
    [fetchData, debounceMs]
  );

  useEffect(() => {
    isMounted.current = true;
    
    // Use debounced fetch when search changes, immediate fetch for pagination
    if (search) {
      debouncedFetch();
    } else {
      fetchData();
    }

    return () => {
      isMounted.current = false;
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [fetchData, debouncedFetch, search, currentPage, pageSize, sortBy, sortOrder, filters, enabled]);

  const setSearch = useCallback((value: string) => {
    setSearchState(value);
    setCurrentPage(1); // Reset to first page on search
  }, []);

  const setSort = useCallback((by: string, order: "asc" | "desc") => {
    setSortBy(by);
    setSortOrder(order);
    setCurrentPage(1);
  }, []);

  const setFilters = useCallback((newFilters: Record<string, any>) => {
    setFiltersState(newFilters);
    setCurrentPage(1);
  }, []);

  const setPage = useCallback((page: number) => {
    setCurrentPage(Math.max(1, Math.min(page, totalPages)));
  }, [totalPages]);

  const refresh = useCallback(() => {
    // Clear cache for this endpoint
    apiCache.invalidatePattern(endpoint);
    fetchData();
  }, [endpoint, fetchData]);

  return {
    data,
    isLoading,
    isFetching,
    error,
    pagination: {
      currentPage,
      totalPages,
      totalItems,
      pageSize,
    },
    setPage,
    setPageSize,
    setSearch,
    setSort,
    setFilters,
    refetch: fetchData,
    refresh,
  };
}

// Hook for infinite scroll
interface UseInfiniteScrollOptions<T> {
  endpoint: string;
  fetcher: (page: number, perPage: number) => Promise<PaginatedResponse<T>>;
  perPage?: number;
  enabled?: boolean;
}

interface UseInfiniteScrollResult<T> {
  data: T[];
  isLoading: boolean;
  isFetchingMore: boolean;
  hasMore: boolean;
  error: Error | null;
  loadMore: () => void;
  refresh: () => void;
}

export function useInfiniteScroll<T>({
  endpoint,
  fetcher,
  perPage = 20,
  enabled = true,
}: UseInfiniteScrollOptions<T>): UseInfiniteScrollResult<T> {
  const [data, setData] = useState<T[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFetchingMore, setIsFetchingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [page, setPage] = useState(1);
  
  const isMounted = useRef(true);

  const fetchPage = useCallback(async (pageNum: number, append = false) => {
    if (!enabled) return;

    if (pageNum === 1) {
      setIsLoading(true);
    } else {
      setIsFetchingMore(true);
    }

    try {
      const response = await fetcher(pageNum, perPage);
      
      if (isMounted.current) {
        const newData = response.data || [];
        setData(prev => append ? [...prev, ...newData] : newData);
        
        const total = response.meta?.total || response.total || 0;
        const currentTotal = append ? data.length + newData.length : newData.length;
        setHasMore(currentTotal < total);
      }
    } catch (err) {
      if (isMounted.current) {
        const error = err instanceof Error ? err : new Error(String(err));
        setError(error);
      }
    } finally {
      if (isMounted.current) {
        setIsLoading(false);
        setIsFetchingMore(false);
      }
    }
  }, [endpoint, fetcher, perPage, enabled, data.length]);

  useEffect(() => {
    isMounted.current = true;
    fetchPage(1, false);
    return () => {
      isMounted.current = false;
    };
  }, [fetchPage]);

  const loadMore = useCallback(() => {
    if (!isFetchingMore && hasMore) {
      const nextPage = page + 1;
      setPage(nextPage);
      fetchPage(nextPage, true);
    }
  }, [isFetchingMore, hasMore, page, fetchPage]);

  const refresh = useCallback(() => {
    setPage(1);
    setData([]);
    setHasMore(true);
    fetchPage(1, false);
  }, [fetchPage]);

  return {
    data,
    isLoading,
    isFetchingMore,
    hasMore,
    error,
    loadMore,
    refresh,
  };
}
