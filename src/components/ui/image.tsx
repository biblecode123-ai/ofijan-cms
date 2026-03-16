"use client";

import Image from "next/image";
import { useState, useCallback } from "react";
import { cn } from "@/lib/utils";

interface OptimizedImageProps {
  /** Image source URL */
  src: string;
  /** Alternative text for accessibility */
  alt: string;
  /** Image width */
  width?: number;
  /** Image height */
  height?: number;
  /** CSS class name */
  className?: string;
  /** Show a blurred placeholder while loading */
  showBlur?: boolean;
  /** Error fallback image URL */
  fallbackSrc?: string;
  /** Fill the parent container */
  fill?: boolean;
  /** Image priority (eager load) */
  priority?: boolean;
  /** Custom styles */
  style?: React.CSSProperties;
}

/**
 * OptimizedImage - Next.js Image component with lazy loading and optimization
 * 
 * Features:
 * - Lazy loading by default
 * - Blur placeholder while loading
 * - Error fallback
 * - Automatic WebP/AVIF format serving
 * - Responsive image sizing
 */
export function OptimizedImage({
  src,
  alt,
  width,
  height,
  className,
  showBlur = true,
  fallbackSrc = "/placeholder.png",
  fill = false,
  priority = false,
  style,
}: OptimizedImageProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  const handleLoad = useCallback(() => {
    setIsLoading(false);
  }, []);

  const handleError = useCallback(() => {
    setIsLoading(false);
    setHasError(true);
  }, []);

  return (
    <div className={cn("relative overflow-hidden", className)}>
      {/* Loading placeholder */}
      {isLoading && !hasError && (
        <div className="absolute inset-0 z-10 bg-slate-200 animate-pulse" />
      )}
      
      <Image
        src={hasError ? fallbackSrc : src}
        alt={alt}
        width={fill ? undefined : width}
        height={fill ? undefined : height}
        fill={fill}
        priority={priority}
        loading={priority ? "eager" : "lazy"}
        onLoad={handleLoad}
        onError={handleError}
        className={cn(
          "transition-opacity duration-300",
          isLoading ? "opacity-0" : "opacity-100",
          fill && "object-cover"
        )}
        style={style}
        // Use blur placeholder for better UX
        placeholder={showBlur ? "blur" : "empty"}
        blurDataURL="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
        // Optimize for different device sizes
        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
      />
    </div>
  );
}

/**
 * AvatarImage - Optimized avatar component with lazy loading
 */
interface AvatarImageProps {
  /** Image source URL */
  src: string;
  /** Alternative text */
  alt: string;
  /** Avatar size */
  size?: "sm" | "md" | "lg" | "xl";
  /** CSS class name */
  className?: string;
}

const avatarSizes = {
  sm: 32,
  md: 40,
  lg: 64,
  xl: 96,
};

export function AvatarImage({
  src,
  alt,
  size = "md",
  className,
}: AvatarImageProps) {
  const dimension = avatarSizes[size];

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-full bg-slate-100",
        className
      )}
      style={{ width: dimension, height: dimension }}
    >
      <OptimizedImage
        src={src}
        alt={alt}
        width={dimension}
        height={dimension}
        className="object-cover"
      />
    </div>
  );
}

export default OptimizedImage;
