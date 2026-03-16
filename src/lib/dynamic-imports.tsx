"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, useRef } from "react";

/**
 * Dynamic imports for code splitting
 * 
 * Usage:
 * const HeavyChart = lazyImport(() => import('./HeavyChart'));
 * 
 * This will:
 * - Split the code into separate chunks
 * - Only load the component when needed
 * - Show a loading fallback while loading
 */

// Default loading component
function DefaultLoading() {
  return (
    <div className="flex items-center justify-center p-4">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    </div>
  );
}

/**
 * Create a dynamic import with loading state
 * @param loader - Dynamic import loader function
 */
export function lazyImport<T extends React.ComponentType<unknown>>(
  loader: () => Promise<{ default: T }>
) {
  return dynamic(loader, {
    loading: () => <DefaultLoading />,
    ssr: false,
  });
}

/**
 * Create a component that loads only when visible in viewport
 * Uses Intersection Observer
 */
interface LazyLoadProps {
  /** Component to load when visible */
  children: React.ReactNode;
  /** Distance from viewport to start loading */
  rootMargin?: string;
  /** Placeholder while not loaded */
  placeholder?: React.ReactNode;
}

/**
 * LazyLoad - Component that only renders children when in viewport
 * Useful for heavy components that should only load when needed
 */
export function LazyLoad({ 
  children, 
  rootMargin = "100px",
  placeholder = <div className="h-64 bg-slate-50 animate-pulse rounded-lg" />
}: LazyLoadProps) {
  const [isVisible, setIsVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin }
    );

    if (ref.current) {
      observer.observe(ref.current);
    }

    return () => observer.disconnect();
  }, [rootMargin]);

  return (
    <div ref={ref}>
      {isVisible ? children : placeholder}
    </div>
  );
}
