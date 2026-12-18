"use client";

import React, { useState, useEffect, useCallback, memo } from "react";
import { cn } from "@/lib/utils";
import { safeRender } from "@/lib/utils/safe-render";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DeleteButton } from "@/components/ui/DeleteButton";
import {
  Loader2,
  Plus,
  Search,
  MoreVertical,
  Edit,
  Trash2,
  Eye,
  ChevronLeft,
  ChevronRight,
  Filter,
} from "lucide-react";
import { MobileCardView } from "./mobile-card-view";

export interface Column<T> {
  key: string;
  // ReactNode so consumers can put interactive controls (e.g. a select-all
  // checkbox) in the header, not just plain text.
  header: React.ReactNode;
  render?: (item: T) => React.ReactNode;
  sortable?: boolean;
}

export interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface AdminDataTableProps<T> {
  title: string;
  description?: string;
  columns: Column<T>[];
  data: T[];
  loading: boolean;
  error?: string | null;
  pagination?: PaginationInfo;
  onPageChange?: (page: number) => void;
  onSearch?: (query: string) => void;
  onRetry?: () => void;
  searchPlaceholder?: string;
  searchValue?: string;
  onAdd?: () => void;
  addLabel?: string;
  customAdd?: string;
  onCustomAdd?: () => void;
  onView?: (item: T) => void;
  onEdit?: (item: T) => void;
  onDelete?: (item: T) => void;
  actions?: Array<{
    label: string;
    onClick: (item: T) => void;
    icon?: React.ElementType;
  }>;
  emptyMessage?: string;
  filters?: React.ReactNode;
}

// Memoized action button component to prevent unnecessary re-renders
type ActionItem = { id: string | number };
const ActionButton = memo(function ActionButton({
  item,
  onView,
  onEdit,
  onDelete,
  actions,
}: {
  item: ActionItem;
  onView?: (item: ActionItem) => void;
  onEdit?: (item: ActionItem) => void;
  onDelete?: (item: ActionItem) => void;
  actions?: Array<{
    label: string;
    onClick: (item: ActionItem) => void;
    icon?: React.ElementType;
  }>;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
        >
          <MoreVertical className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {onView && (
          <DropdownMenuItem onClick={() => onView(item)}>
            <Eye className="h-4 w-4 mr-2" />
            View
          </DropdownMenuItem>
        )}
        {onEdit && (
          <DropdownMenuItem onClick={() => onEdit(item)}>
            <Edit className="h-4 w-4 mr-2" />
            Edit
          </DropdownMenuItem>
        )}
        {actions?.map((action, i) => (
          <DropdownMenuItem
            key={i}
            onClick={() => action.onClick(item)}
          >
            {action.icon && (
              <action.icon className="h-4 w-4 mr-2" />
            )}
            {action.label}
          </DropdownMenuItem>
        ))}
        {onDelete && (
          <DropdownMenuItem
            className="p-0"
            onSelect={(e) => e.preventDefault()}
          >
            <DeleteButton
              onDelete={() => onDelete(item)}
              label="Delete"
              className="w-full justify-start text-red-600 bg-transparent hover:bg-red-50 hover:text-red-700"
            />
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
});

export function AdminDataTable<T extends { id: string | number }>({
  title,
  description,
  columns,
  data,
  loading,
  error,
  pagination,
  onPageChange,
  onSearch,
  onRetry,
  searchPlaceholder = "Search...",
  searchValue,
  onAdd,
  addLabel = "Add New",
  customAdd,
  onCustomAdd,
  onView,
  onEdit,
  onDelete,
  actions,
  emptyMessage = "No data found",
  filters,
}: AdminDataTableProps<T>) {
  const [internalSearchQuery, setInternalSearchQuery] = useState("");
  const searchQuery = searchValue !== undefined ? searchValue : internalSearchQuery;

  const handleSearch = () => {
    onSearch?.(searchQuery);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  const handleSearchInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInternalSearchQuery(e.target.value);
    onSearch?.(e.target.value);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#E0E1DA] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-[28px] font-semibold leading-none tracking-[-0.03em] text-[#1B1A22]">{title}</h1>
          {description && (
            <p className="mt-1.5 text-sm text-[#6E6D78]">{description}</p>
          )}
        </div>
        <div className="flex flex-col sm:flex-row gap-2 mt-2 sm:mt-0">
          {customAdd && (
            <Button onClick={onCustomAdd} variant="outline">
              {customAdd}
            </Button>
          )}
          {onAdd && (
            <Button onClick={onAdd}>
              <Plus className="h-4 w-4 mr-2" />
              {addLabel}
            </Button>
          )}
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {onSearch && (
          <div className="relative flex-1 w-full sm:max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A99A3]" />
            <Input
              type="search"
              placeholder={searchPlaceholder}
              value={searchQuery}
              onChange={handleSearchInputChange}
              onKeyDown={handleKeyDown}
              className="pl-10"
            />
          </div>
        )}
        {filters && (
          <div className="flex flex-wrap gap-2">
            {filters}
          </div>
        )}
      </div>

      {/* Content */}
      <Card className="cms-panel overflow-hidden shadow-none">
        {/* ─── Mobile Card View (< sm) ─── */}
        <div className="block sm:hidden">
          <CardContent className="p-3 sm:p-0">
            <MobileCardView
              data={(loading ? [] : data) as { id: string | number }[]}
              columns={columns as Column<any>[]}
              loading={loading}
              error={error}
              onRetry={onRetry}
              pagination={pagination}
              onPageChange={onPageChange}
              onView={onView as ((item: { id: string | number }) => void) | undefined}
              onEdit={onEdit as ((item: { id: string | number }) => void) | undefined}
              onDelete={onDelete as ((item: { id: string | number }) => void) | undefined}
              actions={actions as Array<{ label: string; onClick: (item: { id: string | number }) => void; icon?: React.ElementType }> | undefined}
              emptyMessage={emptyMessage}
            />
          </CardContent>
        </div>

        {/* ─── Desktop Table View (>= sm) ─── */}
        <div className="hidden sm:block">
          {loading ? (
            <CardContent className="flex h-64 items-center justify-center">
              <div className="flex flex-col items-center gap-3">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="text-sm text-[#6E6D78]">Loading...</p>
              </div>
            </CardContent>
          ) : error ? (
            <CardContent className="flex flex-col h-64 items-center justify-center gap-4">
              <div className="text-center">
                <p className="text-red-500 mb-2">{error}</p>
                {onRetry && (
                  <Button onClick={onRetry} variant="outline" size="sm">
                    <Loader2 className="h-4 w-4 mr-2" />
                    Retry
                  </Button>
                )}
              </div>
            </CardContent>
          ) : !Array.isArray(data) || data.length === 0 ? (
            <CardContent className="flex h-64 items-center justify-center">
              <p className="text-sm text-[#6E6D78]">{emptyMessage}</p>
            </CardContent>
          ) : (
            <>
              <div className="overflow-x-auto relative">
                {/* Fade indicators for horizontal scroll */}
                <div className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-white/80 to-transparent z-10" />
                <Table className="min-w-[600px] md:min-w-[760px]">
                  <TableHeader>
                    <TableRow className="bg-[#FAFAF8] hover:bg-[#FAFAF8]">
                      {columns.map((column, colIdx) => {
                        // Hide non-essential columns on small screens
                        const hideOnMobile = colIdx >= 2 && colIdx < columns.length - 1;
                        return (
                          <TableHead
                            key={column.key}
                            className={cn(
                              "font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-[#6E6D78] whitespace-nowrap",
                              hideOnMobile && "hidden md:table-cell"
                            )}
                          >
                            {column.header}
                          </TableHead>
                        );
                      })}
                      {(onView || onEdit || onDelete || actions) && (
                        <TableHead className="w-[60px] md:w-20 sticky right-0 bg-[#FAFAF8] z-10 shadow-[-4px_0_8px_-4px_rgba(0,0,0,0.05)]">
                          <span className="sr-only md:not-sr-only">Actions</span>
                        </TableHead>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {Array.isArray(data) && data.map((item, index) => (
                      <TableRow
                        key={item.id}
                        className="hover:bg-[#FAFAF8] transition-colors"
                      >
                        {columns.map((column, colIdx) => {
                          const hideOnMobile = colIdx >= 2 && colIdx < columns.length - 1;
                          return (
                            <TableCell 
                              key={column.key} 
                              className={cn(
                                "2xl:text-[15px]",
                                hideOnMobile && "hidden md:table-cell"
                              )}
                            >
                              {column.render
                                ? column.render(item)
                                : safeRender((item as any)[column.key])}
                            </TableCell>
                          );
                        })}
                        {(onView || onEdit || onDelete || actions) && (
                          <TableCell className="sticky right-0 bg-white z-10 shadow-[-4px_0_8px_-4px_rgba(0,0,0,0.05)]">
                            <ActionButton
                              item={item}
                              onView={onView as ((item: ActionItem) => void) | undefined}
                              onEdit={onEdit as ((item: ActionItem) => void) | undefined}
                              onDelete={onDelete as ((item: ActionItem) => void) | undefined}
                              actions={actions as Array<{ label: string; onClick: (item: ActionItem) => void; icon?: React.ElementType }> | undefined}
                            />
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              {pagination && pagination.totalPages > 0 && (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between px-4 sm:px-6 py-4 border-t border-[#E0E1DA]">
                  <div className="text-xs sm:text-sm text-slate-500">
                    Showing {(pagination.page - 1) * pagination.limit + 1} to{" "}
                    {Math.min(pagination.page * pagination.limit, pagination.total)}{" "}
                    of {pagination.total} results
                  </div>
                  <div className="flex items-center gap-2 self-end sm:self-auto">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onPageChange?.(pagination.page - 1)}
                      disabled={pagination.page <= 1}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span className="text-sm 2xl:text-base text-slate-600">
                      Page {pagination.page} of {pagination.totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onPageChange?.(pagination.page + 1)}
                      disabled={pagination.page >= pagination.totalPages}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </Card>
    </div>
  );
}
