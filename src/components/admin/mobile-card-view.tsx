"use client";

import React, { useState, useRef, useCallback, memo } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Eye,
  Edit,
  Trash2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import type { Column, PaginationInfo } from "./admin-data-table";
import { safeRender } from "@/lib/utils/safe-render";

// ─── Swipe Handler Hook ───────────────────────────────────────────────────────

const SWIPE_THRESHOLD = 80;
const MAX_REVEAL = 180;

function useSwipeReveal(disabled = false) {
  const [revealed, setRevealed] = useState(false);
  const [offsetX, setOffsetX] = useState(0);
  const startX = useRef(0);
  const isSwiping = useRef(false);

  const onTouchStart = useCallback(
    (e: React.TouchEvent) => {
      if (disabled) return;
      startX.current = e.touches[0].clientX;
      isSwiping.current = false;
    },
    [disabled]
  );

  const onTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (disabled) return;
      const diff = startX.current - e.touches[0].clientX;
      if (diff > 5) isSwiping.current = true;
      if (diff > 0) {
        setOffsetX(Math.min(diff, MAX_REVEAL));
      } else {
        setOffsetX(0);
      }
    },
    [disabled]
  );

  const onTouchEnd = useCallback(() => {
    if (disabled) return;
    if (!isSwiping.current) return;
    if (offsetX > SWIPE_THRESHOLD) {
      setRevealed(true);
      setOffsetX(MAX_REVEAL);
    } else {
      setRevealed(false);
      setOffsetX(0);
    }
    isSwiping.current = false;
  }, [disabled, offsetX]);

  const closeReveal = useCallback(() => {
    setRevealed(false);
    setOffsetX(0);
  }, []);

  return {
    revealed,
    style: { transform: `translateX(-${offsetX}px)` } as React.CSSProperties,
    handlers: { onTouchStart, onTouchMove, onTouchEnd },
    closeReveal,
  };
}

// ─── Action Strip ─────────────────────────────────────────────────────────────

interface ActionStripProps {
  item: { id: string | number };
  onView?: (item: { id: string | number }) => void;
  onEdit?: (item: { id: string | number }) => void;
  onDelete?: (item: { id: string | number }) => void;
  actions?: Array<{
    label: string;
    onClick: (item: { id: string | number }) => void;
    icon?: React.ElementType;
  }>;
}

function ActionStrip({
  item,
  onView,
  onEdit,
  onDelete,
  actions,
}: ActionStripProps) {
  const hasActions = !!(onView || onEdit || onDelete || (actions && actions.length > 0));
  if (!hasActions) return null;

  return (
    <div className="flex flex-row gap-1.5 flex-wrap">
      {onView && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => onView(item)}
          className="h-8 px-2.5 text-xs gap-1 border-slate-200 text-slate-600 hover:bg-slate-50"
        >
          <Eye className="h-3.5 w-3.5" />
          <span>View</span>
        </Button>
      )}
      {onEdit && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => onEdit(item)}
          className="h-8 px-2.5 text-xs gap-1 border-slate-200 text-indigo-600 hover:bg-indigo-50"
        >
          <Edit className="h-3.5 w-3.5" />
          <span>Edit</span>
        </Button>
      )}
      {actions?.map((action, i) => (
        <Button
          key={i}
          variant="outline"
          size="sm"
          onClick={() => action.onClick(item)}
          className="h-8 px-2.5 text-xs gap-1 border-slate-200 text-slate-600 hover:bg-slate-50"
        >
          {action.icon && <action.icon className="h-3.5 w-3.5" />}
          <span>{action.label}</span>
        </Button>
      ))}
      {onDelete && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => onDelete(item)}
          className="h-8 px-2.5 text-xs gap-1 border-red-200 text-red-600 hover:bg-red-50"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Delete</span>
        </Button>
      )}
    </div>
  );
}

// ─── Mobile Card ──────────────────────────────────────────────────────────────

interface MobileCardProps {
  item: { id: string | number };
  columns: Column<any>[];
  index: number;
  onView?: (item: { id: string | number }) => void;
  onEdit?: (item: { id: string | number }) => void;
  onDelete?: (item: { id: string | number }) => void;
  actions?: Array<{
    label: string;
    onClick: (item: { id: string | number }) => void;
    icon?: React.ElementType;
  }>;
}

const MobileCard = memo(function MobileCard({
  item,
  columns,
  index,
  onView,
  onEdit,
  onDelete,
  actions,
}: MobileCardProps) {
  const hasActions = !!(onView || onEdit || onDelete || (actions && actions.length > 0));
  const { revealed, style, handlers, closeReveal } = useSwipeReveal(!hasActions);

  const primaryCols = columns.slice(0, 2);
  const detailCols = columns.slice(2);

  return (
    <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      {/* Revealed action buttons (behind the card on swipe) */}
      {hasActions && (
        <div
          className={cn(
            "absolute inset-y-0 right-0 flex items-center px-3 gap-2 bg-slate-100 transition-opacity duration-200",
            revealed ? "opacity-100" : "opacity-0 pointer-events-none"
          )}
          style={{ width: `${MAX_REVEAL}px` }}
        >
          <div className="flex flex-col gap-1.5">
            {onView && (
              <button
                onClick={() => { onView(item); closeReveal(); }}
                className="flex items-center justify-center h-9 w-9 rounded-lg bg-white shadow-sm border border-slate-200 text-slate-600 active:scale-95 transition-transform"
                aria-label="View"
              >
                <Eye className="h-4 w-4" />
              </button>
            )}
            {onEdit && (
              <button
                onClick={() => { onEdit(item); closeReveal(); }}
                className="flex items-center justify-center h-9 w-9 rounded-lg bg-white shadow-sm border border-slate-200 text-indigo-600 active:scale-95 transition-transform"
                aria-label="Edit"
              >
                <Edit className="h-4 w-4" />
              </button>
            )}
            {onDelete && (
              <button
                onClick={() => { onDelete(item); closeReveal(); }}
                className="flex items-center justify-center h-9 w-9 rounded-lg bg-white shadow-sm border border-red-200 text-red-600 active:scale-95 transition-transform"
                aria-label="Delete"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Card content — slides left on swipe */}
      <div
        {...handlers}
        className={cn(
          "relative bg-white rounded-xl transition-transform duration-200 ease-out touch-pan-y",
          !revealed && "cursor-default"
        )}
        style={style}
      >
        <div className="p-4">
          {/* Primary info (first 2 columns) */}
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="min-w-0 flex-1 space-y-1">
              {primaryCols.map((col) => (
                <div key={col.key} className="text-sm">
                  {col.render
                    ? col.render(item)
                    : safeRender((item as any)[col.key])}
                </div>
              ))}
            </div>
            {/* Row number badge */}
            <Badge
              variant="outline"
              className="shrink-0 text-[10px] text-slate-400 border-slate-200 font-mono px-1.5"
            >
              #{index + 1}
            </Badge>
          </div>

          {/* Detail columns as labeled rows */}
          {detailCols.length > 0 && (
            <div className="border-t border-slate-100 pt-3 space-y-2">
              {detailCols.map((col) => {
                const value = col.render
                  ? col.render(item)
                  : safeRender((item as any)[col.key]);
                return (
                  <div
                    key={col.key}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-slate-400 font-medium shrink-0 w-[35%] truncate">
                      {col.header}
                    </span>
                    <span className="text-slate-700 text-right min-w-0 flex-1 truncate">
                      {value}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Action buttons always visible at bottom */}
          {hasActions && (
            <div className="border-t border-slate-100 pt-3 mt-3">
              <ActionStrip
                item={item}
                onView={onView}
                onEdit={onEdit}
                onDelete={onDelete}
                actions={actions}
              />
              <p className="text-[10px] text-slate-300 text-center mt-2">
                Swipe left for quick actions
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

// ─── Mobile Card View ─────────────────────────────────────────────────────────

interface MobileCardViewProps {
  data: { id: string | number }[];
  columns: Column<any>[];
  loading: boolean;
  error?: string | null;
  onRetry?: () => void;
  pagination?: PaginationInfo;
  onPageChange?: (page: number) => void;
  onView?: (item: { id: string | number }) => void;
  onEdit?: (item: { id: string | number }) => void;
  onDelete?: (item: { id: string | number }) => void;
  actions?: Array<{
    label: string;
    onClick: (item: { id: string | number }) => void;
    icon?: React.ElementType;
  }>;
  emptyMessage?: string;
}

export function MobileCardView({
  data,
  columns,
  loading,
  error,
  onRetry,
  pagination,
  onPageChange,
  onView,
  onEdit,
  onDelete,
  actions,
  emptyMessage = "No data found",
}: MobileCardViewProps) {
  if (loading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-slate-200 bg-white p-4 animate-pulse"
          >
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-slate-100 rounded w-3/4" />
                <div className="h-3 bg-slate-100 rounded w-1/2" />
              </div>
              <div className="h-5 w-12 bg-slate-100 rounded-full" />
            </div>
            <div className="border-t border-slate-100 pt-3 space-y-2">
              <div className="h-3 bg-slate-100 rounded w-full" />
              <div className="h-3 bg-slate-100 rounded w-5/6" />
              <div className="h-3 bg-slate-100 rounded w-2/3" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-16">
        <div className="text-center">
          <p className="text-red-500 text-sm mb-2">{error}</p>
          {onRetry && (
            <Button onClick={onRetry} variant="outline" size="sm">
              Retry
            </Button>
          )}
        </div>
      </div>
    );
  }

  if (!Array.isArray(data) || data.length === 0) {
    return (
      <div className="flex items-center justify-center py-16">
        <p className="text-slate-500 text-sm">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {data.map((item, index) => (
        <MobileCard
          key={item.id}
          item={item}
          columns={columns}
          index={index}
          onView={onView}
          onEdit={onEdit}
          onDelete={onDelete}
          actions={actions}
        />
      ))}

      {pagination && pagination.totalPages > 0 && (
        <div className="flex flex-col gap-3 pt-2">
          <div className="text-xs text-slate-500 text-center">
            Page {pagination.page} of {pagination.totalPages}
            {" · "}
            {pagination.total} results
          </div>
          <div className="flex items-center justify-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onPageChange?.(pagination.page - 1)}
              disabled={pagination.page <= 1}
              className="h-9 px-3"
            >
              <ChevronLeft className="h-4 w-4 mr-1" />
              Prev
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onPageChange?.(pagination.page + 1)}
              disabled={pagination.page >= pagination.totalPages}
              className="h-9 px-3"
            >
              Next
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
