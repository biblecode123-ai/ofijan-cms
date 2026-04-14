"use client";

import React, { useCallback, useMemo } from "react";
import { FixedSizeList, VariableSizeList, ListChildComponentProps } from "react-window";
import { cn } from "@/lib/utils";

interface VirtualizedListProps<T> {
  items: T[];
  height?: number;
  width?: number | string;
  itemSize?: number;
  estimatedItemSize?: number;
  overscanCount?: number;
  renderItem: (item: T, index: number) => React.ReactNode;
  renderEmpty?: () => React.ReactNode;
  className?: string;
  useVariableHeight?: boolean;
  getItemSize?: (index: number) => number;
}

export function VirtualizedList<T>({
  items,
  height = 400,
  width = "100%",
  itemSize = 60,
  estimatedItemSize = 60,
  overscanCount = 5,
  renderItem,
  renderEmpty,
  className,
  useVariableHeight = false,
  getItemSize,
}: VirtualizedListProps<T>) {
  const Row = useCallback(
    ({ index, style }: ListChildComponentProps) => (
      <div style={style} className="px-2">
        {renderItem(items[index], index)}
      </div>
    ),
    [items, renderItem]
  );

  if (items.length === 0) {
    return renderEmpty ? (
      <div className={cn("flex items-center justify-center", className)}>
        {renderEmpty()}
      </div>
    ) : null;
  }

  if (useVariableHeight && getItemSize) {
    return (
      <VariableSizeList
        height={height}
        width={width}
        itemCount={items.length}
        itemSize={getItemSize}
        overscanCount={overscanCount}
        className={className}
      >
        {Row}
      </VariableSizeList>
    );
  }

  return (
    <FixedSizeList
      height={height}
      width={width}
      itemCount={items.length}
      itemSize={itemSize}
      overscanCount={overscanCount}
      className={className}
    >
      {Row}
    </FixedSizeList>
  );
}

interface VirtualizedTableProps<T> {
  items: T[];
  columns: Array<{
    key: string;
    header: string;
    width?: number;
    render?: (item: T) => React.ReactNode;
  }>;
  height?: number;
  rowHeight?: number;
  renderActions?: (item: T) => React.ReactNode;
  onRowClick?: (item: T) => void;
  className?: string;
  emptyMessage?: string;
}

export function VirtualizedTable<T extends { id: string | number }>({
  items,
  columns,
  height = 400,
  rowHeight = 50,
  renderActions,
  onRowClick,
  className,
  emptyMessage = "No data found",
}: VirtualizedTableProps<T>) {
  const totalWidth = useMemo(
    () => columns.reduce((sum, col) => sum + (col.width || 150), 0),
    [columns]
  );

  const Row = useCallback(
    ({ index, style }: ListChildComponentProps) => {
      const item = items[index];
      return (
        <div
          style={style}
          className={cn(
            "flex items-center border-b hover:bg-slate-50 transition-colors",
            onRowClick && "cursor-pointer"
          )}
          onClick={() => onRowClick?.(item)}
        >
          {columns.map((col) => (
            <div
              key={col.key}
              className="px-4 py-2 truncate"
              style={{ width: col.width || 150, flexShrink: 0 }}
            >
              {col.render ? col.render(item) : (item as any)[col.key]}
            </div>
          ))}
          {renderActions && (
            <div className="px-4 py-2 flex-shrink-0">{renderActions(item)}</div>
          )}
        </div>
      );
    },
    [items, columns, renderActions, onRowClick]
  );

  if (items.length === 0) {
    return (
      <div className={cn("flex items-center justify-center h-40 text-slate-500", className)}>
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className={cn("border rounded-lg overflow-hidden", className)}>
      <div
        className="flex bg-slate-50 border-b font-semibold"
        style={{ width: totalWidth + (renderActions ? 100 : 0) }}
      >
        {columns.map((col) => (
          <div
            key={col.key}
            className="px-4 py-3"
            style={{ width: col.width || 150, flexShrink: 0 }}
          >
            {col.header}
          </div>
        ))}
        {renderActions && (
          <div className="px-4 py-3" style={{ width: 100, flexShrink: 0 }}>
            Actions
          </div>
        )}
      </div>
      <div style={{ height, overflow: "auto" }}>
        <FixedSizeList
          height={height}
          width={totalWidth + (renderActions ? 100 : 0)}
          itemCount={items.length}
          itemSize={rowHeight}
          overscanCount={5}
        >
          {Row}
        </FixedSizeList>
      </div>
    </div>
  );
}
