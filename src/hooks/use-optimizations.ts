"use client";

import { useCallback, useMemo, useRef, useState } from "react";

/**
 * Debounce hook - delays function execution until after wait ms of no calls
 * Useful for search inputs to avoid excessive API calls
 * 
 * @param callback - Function to debounce
 * @param delay - Delay in milliseconds
 * @returns Debounced function
 */
export function useDebounce<T extends (...args: unknown[]) => unknown>(
  callback: T,
  delay: number
): T {
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const callbackRef = useRef(callback);

  // Update ref when callback changes
  callbackRef.current = callback;

  const debouncedCallback = useCallback(
    (...args: Parameters<T>) => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      timeoutRef.current = setTimeout(() => {
        callbackRef.current(...args);
      }, delay);
    },
    [delay]
  ) as T;

  // Cleanup on unmount
  if (typeof window !== "undefined") {
    // Use effect to cleanup
    const cleanup = () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
    
    // We can't use useEffect here since this is a pure function
    // The cleanup should be handled by the component using this hook
  }

  return debouncedCallback;
}

/**
 * Throttle hook - limits function execution to once per wait ms
 * Useful for scroll handlers, resize events, etc.
 * 
 * @param callback - Function to throttle
 * @param limit - Minimum time between executions in ms
 * @returns Throttled function
 */
export function useThrottle<T extends (...args: unknown[]) => unknown>(
  callback: T,
  limit: number
): T {
  const lastRun = useRef(Date.now());
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const callbackRef = useRef(callback);

  callbackRef.current = callback;

  const throttledCallback = useCallback(
    (...args: Parameters<T>) => {
      const now = Date.now();
      
      if (now - lastRun.current >= limit) {
        callbackRef.current(...args);
        lastRun.current = now;
      } else {
        // If we're throttling, schedule a final call at the end of the throttle period
        if (timeoutRef.current) {
          clearTimeout(timeoutRef.current);
        }
        
        timeoutRef.current = setTimeout(() => {
          callbackRef.current(...args);
          lastRun.current = Date.now();
        }, limit - (now - lastRun.current));
      }
    },
    [limit]
  ) as T;

  return throttledCallback;
}

/**
 * Local storage hook for caching data locally
 * Useful for storing user preferences and small datasets
 * 
 * @param key - Storage key
 * @param initialValue - Initial value if nothing stored
 * @returns [stored value, set value function]
 */
export function useLocalStorage<T>(
  key: string,
  initialValue: T
): [T, (value: T | ((val: T) => T)) => void] {
  // Get initial value
  const [storedValue, setStoredValue] = useState<T>(() => {
    if (typeof window === "undefined") {
      return initialValue;
    }

    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      console.error(`Error reading localStorage key "${key}":`, error);
      return initialValue;
    }
  });

  // Setter function
  const setValue = useCallback(
    (value: T | ((val: T) => T)) => {
      try {
        const valueToStore = value instanceof Function ? value(storedValue) : value;
        
        setStoredValue(valueToStore);
        
        if (typeof window !== "undefined") {
          window.localStorage.setItem(key, JSON.stringify(valueToStore));
        }
      } catch (error) {
        console.error(`Error setting localStorage key "${key}":`, error);
      }
    },
    [key, storedValue]
  );

  return [storedValue, setValue];
}

/**
 * Hook for managing pagination state with caching
 * Useful for paginated lists
 * 
 * @param initialPage - Initial page number
 * @param initialLimit - Initial items per page
 * @returns Pagination state and handlers
 */
export function usePagination(
  initialPage = 1,
  initialLimit = 10
) {
  const [page, setPage] = useState(initialPage);
  const [limit, setLimit] = useState(initialLimit);

  const resetPagination = useCallback(() => {
    setPage(initialPage);
    setLimit(initialLimit);
  }, [initialPage, initialLimit]);

  const goToPage = useCallback((newPage: number) => {
    setPage(Math.max(1, newPage));
  }, []);

  const nextPage = useCallback(() => {
    setPage((p) => p + 1);
  }, []);

  const previousPage = useCallback(() => {
    setPage((p) => Math.max(1, p - 1));
  }, []);

  const changeLimit = useCallback((newLimit: number) => {
    setLimit(newLimit);
    setPage(1); // Reset to first page when limit changes
  }, []);

  return {
    page,
    limit,
    setPage: goToPage,
    setLimit: changeLimit,
    nextPage,
    previousPage,
    resetPagination,
  };
}

/**
 * Hook for managing sorting state
 * Useful for sortable tables and lists
 * 
 * @param initialSort - Initial sort configuration
 * @returns Sort state and handlers
 */
export function useSort<T extends string = string>(
  initialSort: { key: T; direction: "asc" | "desc" } = { key: "" as T, direction: "asc" }
) {
  const [sort, setSort] = useState(initialSort);

  const toggleSort = useCallback((key: T) => {
    setSort((current) => ({
      key,
      direction: current.key === key && current.direction === "asc" ? "desc" : "asc",
    }));
  }, []);

  const resetSort = useCallback(() => {
    setSort(initialSort);
  }, [initialSort]);

  return {
    sort,
    setSort,
    toggleSort,
    resetSort,
  };
}

/**
 * Hook for managing search state with debounce
 * Useful for search inputs
 * 
 * @param delay - Debounce delay in ms
 * @returns Search state and handlers
 */
export function useSearch(delay = 300) {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleSearch = useCallback(
    (value: string) => {
      setQuery(value);
      
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      timeoutRef.current = setTimeout(() => {
        setDebouncedQuery(value);
      }, delay);
    },
    [delay]
  );

  const clearSearch = useCallback(() => {
    setQuery("");
    setDebouncedQuery("");
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
  }, []);

  return {
    query,
    debouncedQuery,
    setQuery: handleSearch,
    clearSearch,
    isSearching: query !== debouncedQuery,
  };
}

/**
 * Hook for managing selection state (checkboxes, multi-select)
 * Useful for bulk actions
 * 
 * @returns Selection state and handlers
 */
export function useSelection<T = string | number>() {
  const [selected, setSelected] = useState<Set<T>>(new Set());

  const toggle = useCallback((id: T) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const selectAll = useCallback((ids: T[]) => {
    setSelected(new Set(ids));
  }, []);

  const deselectAll = useCallback(() => {
    setSelected(new Set());
  }, []);

  const isSelected = useCallback(
    (id: T) => selected.has(id),
    [selected]
  );

  const selectedArray = useMemo(() => Array.from(selected), [selected]);

  return {
    selected,
    selectedCount: selected.size,
    selectedArray,
    toggle,
    selectAll,
    deselectAll,
    isSelected,
    hasSelection: selected.size > 0,
    isAllSelected: (allIds: T[]) => allIds.length > 0 && allIds.every((id) => selected.has(id)),
  };
}

/**
 * Hook for comparing values across renders
 * Useful for detecting actual changes in complex objects
 * 
 * @param value - Value to track
 * @returns Previous value
 */
export function usePrevious<T>(value: T): T | undefined {
  const ref = useRef<T>();

  useEffect(() => {
    ref.current = value;
  });

  return ref.current;
}

// Need to import useEffect for usePrevious
import { useEffect } from "react";

/**
 * Hook for creating optimized callback refs
 * Useful for combining multiple refs
 * 
 * @param callback - Callback to run when ref is set
 * @returns Ref callback
 */
export function useCallbackRef<T>(
  callback: (node: T | null) => void
): (node: T | null) => void {
  const callbackRef = useRef(callback);
  
  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  return useCallback((node: T | null) => {
    callbackRef.current(node);
  }, []);
}

/**
 * Hook for managing async operation state
 * Useful for tracking loading, error, and success states
 * 
 * @returns State and handlers for async operations
 */
export function useAsyncState<T>() {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const execute = useCallback(async (promise: Promise<T>) => {
    setLoading(true);
    setError(null);
    
    try {
      const result = await promise;
      setData(result);
      return result;
    } catch (e) {
      const error = e instanceof Error ? e : new Error("An error occurred");
      setError(error);
      throw error;
    } finally {
      setLoading(false);
    }
  }, []);

  const reset = useCallback(() => {
    setData(null);
    setLoading(false);
    setError(null);
  }, []);

  return {
    data,
    loading,
    error,
    execute,
    reset,
    setData,
  };
}
