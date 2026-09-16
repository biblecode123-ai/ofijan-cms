"use client";

import React from "react";
import { safeRender } from "@/lib/utils/safe-render";
import { TableCell } from "@/components/ui/table";

/**
 * SafeValue — drop-in replacement for `{value}` in JSX.
 *
 * Automatically extracts strings from objects, preventing
 * React error #31 ("Objects not valid as a React child").
 *
 * Usage:
 *   <SafeValue value={item.department} fallback="—" />
 *   <SafeValue value={item.name} className="font-bold" />
 */
export function SafeValue({
  value,
  fallback = "",
  className,
  as: Tag = "span",
}: {
  value: any;
  fallback?: React.ReactNode;
  className?: string;
  as?: React.ElementType;
}) {
  const rendered = safeRender(value);
  if (!rendered) {
    return fallback ? <>{fallback}</> : null;
  }
  return <Tag className={className}>{rendered}</Tag>;
}

/**
 * SafeTableCell — wraps the existing TableCell component with safeRender.
 *
 * Usage:
 *   <SafeTableCell>{student.department_name}</SafeTableCell>
 *   <SafeTableCell fallback="—">{item.college}</SafeTableCell>
 */
export function SafeTableCell({
  children,
  fallback = "",
  className,
}: {
  children: any;
  fallback?: React.ReactNode;
  className?: string;
}) {
  const rendered = safeRender(children);
  if (!rendered) {
    return <TableCell className={className}>{fallback}</TableCell>;
  }
  return <TableCell className={className}>{rendered}</TableCell>;
}
