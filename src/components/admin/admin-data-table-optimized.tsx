"use client";

import React, { useState, useMemo, useCallback, memo } from "react";
import { safeRender } from "@/lib/utils/safe-render";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SkeletonTable, SkeletonList } from "@/components/ui/skeleton";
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

export interface Column<T> {
  key: string;
  header: string;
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
  loading?: boolean;
  error?: string | null;
  pagination?: PaginationInfo;
  onPageChange?: (page: number) => void;
  onSearch?: (query: string) => void;
  searchPlaceholder?: string;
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
  enableServerPagination?: boolean;
}

function AdminDataTableInner<T extends { id: string | number }>({
  title,
  description,
  columns,
  data,
  loading = false,
  error,
  pagination,
  onPageChange,
  onSearch,
  searchPlaceholder = "Search...",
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
  enableServerPagination = false,
}: AdminDataTableProps<T>) {
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const handleSearchChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value;
      setSearchQuery(value);
      if (onSearch) {
        onSearch(value);
      }
    },
    [onSearch]
  );

  const handleSearchKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter" && onSearch) {
        onSearch(searchQuery);
      }
    },
    [onSearch, searchQuery]
  );

  const filteredData = useMemo(() => {
    if (enableServerPagination || !searchQuery) return data;
    return data;
  }, [data, searchQuery, enableServerPagination]);

  const paginatedData = useMemo(() => {
    if (enableServerPagination) return filteredData;
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredData.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredData, currentPage, enableServerPagination]);

  const totalPages = useMemo(() => {
    if (pagination) return pagination.totalPages;
    return Math.ceil(filteredData.length / itemsPerPage);
  }, [pagination, filteredData.length]);

  const handlePageChange = useCallback(
    (newPage: number) => {
      setCurrentPage(newPage);
      if (onPageChange) {
        onPageChange(newPage);
      }
    },
    [onPageChange]
  );

  const renderPagination = useMemo(() => {
    if (!pagination && filteredData.length <= itemsPerPage) return null;

    const displayPagination = pagination || {
      page: currentPage,
      limit: itemsPerPage,
      total: filteredData.length,
      totalPages,
    };

    return (
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between px-2">
        <div className="text-xs sm:text-sm text-slate-500">
          Page {displayPagination.page} of {displayPagination.totalPages}
          <span className="ml-2">({displayPagination.total} total)</span>
        </div>
        <div className="flex items-center gap-2 self-end sm:self-auto">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handlePageChange(displayPagination.page - 1)}
            disabled={displayPagination.page <= 1}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          {Array.from({ length: Math.min(5, displayPagination.totalPages) }, (_, i) => {
            const page = i + 1;
            return (
              <Button
                key={page}
                variant={displayPagination.page === page ? "default" : "outline"}
                size="sm"
                onClick={() => handlePageChange(page)}
              >
                {page}
              </Button>
            );
          })}
          <Button
            variant="outline"
            size="sm"
            onClick={() => handlePageChange(displayPagination.page + 1)}
            disabled={displayPagination.page >= displayPagination.totalPages}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    );
  }, [pagination, filteredData.length, currentPage, totalPages, handlePageChange]);

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
        </CardHeader>
        <CardContent>
          <SkeletonTable rows={10} columns={columns.length} />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between space-y-0 pb-4">
        <div>
          <CardTitle>{title}</CardTitle>
          {description && (
            <p className="text-sm text-slate-500 mt-1">{description}</p>
          )}
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          {customAdd && (
            <Button variant="outline" size="sm" onClick={onCustomAdd}>
              {customAdd}
            </Button>
          )}
          {onAdd && (
            <Button size="sm" onClick={onAdd}>
              <Plus className="h-4 w-4 mr-2" />
              {addLabel}
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
          <div className="relative flex-1 w-full sm:max-w-sm">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder={searchPlaceholder}
              value={searchQuery}
              onChange={handleSearchChange}
              onKeyDown={handleSearchKeyDown}
              className="pl-10"
            />
          </div>
          <div className="flex flex-wrap gap-2">{filters}</div>
        </div>

        {error && (
          <div className="p-4 text-red-500 bg-red-50 rounded-lg">
            {error}
          </div>
        )}

        {filteredData.length === 0 ? (
          <div className="text-center py-8 text-slate-500">
            {emptyMessage}
          </div>
        ) : (
          <>
            <div className="rounded-md border overflow-x-auto">
              <Table className="min-w-[760px]">
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    {columns.map((column) => (
                      <TableHead key={column.key} className="font-semibold">
                        {column.header}
                      </TableHead>
                    ))}
                    {(onView || onEdit || onDelete || actions) && (
                      <TableHead className="w-[100px]">Actions</TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedData.map((item) => (
                    <TableRow key={item.id}>
                      {columns.map((column) => (
                        <TableCell key={column.key}>
                          {column.render
                            ? column.render(item)
                            : safeRender((item as any)[column.key])}
                        </TableCell>
                      ))}
                      {(onView || onEdit || onDelete || actions) && (
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {onView && (
                                <DropdownMenuItem onClick={() => onView(item)}>
                                  <Eye className="mr-2 h-4 w-4" />
                                  View
                                </DropdownMenuItem>
                              )}
                              {onEdit && (
                                <DropdownMenuItem onClick={() => onEdit(item)}>
                                  <Edit className="mr-2 h-4 w-4" />
                                  Edit
                                </DropdownMenuItem>
                              )}
                              {actions?.map((action, index) => (
                                <DropdownMenuItem
                                  key={index}
                                  onClick={() => action.onClick(item)}
                                >
                                  {action.icon && <action.icon className="mr-2 h-4 w-4" />}
                                  {action.label}
                                </DropdownMenuItem>
                              ))}
                              {onDelete && (
                                <DropdownMenuItem
                                  onClick={() => onDelete(item)}
                                  className="text-red-600"
                                >
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  Delete
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {renderPagination}
          </>
        )}
      </CardContent>
    </Card>
  );
}

export const AdminDataTable = memo(AdminDataTableInner) as <T extends { id: string | number }>(
  props: AdminDataTableProps<T>
) => React.ReactElement;
