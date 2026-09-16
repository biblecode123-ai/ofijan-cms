"use client";

import { useCallback, useState } from "react";

/**
 * Shared selection state for the select-rows-and-bulk-apply pattern used by
 * the exams and departments admin pages. Owns the set of selected row ids and
 * the toggling helpers; the table renders the checkboxes and the bulk bar
 * consumes the selection.
 */
export function useBulkSelection() {
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  const toggleSelection = useCallback((id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  // Toggle only the CURRENT page's rows — selections made on other pages are
  // preserved so admins can collect rows across pages before bulk-applying.
  const toggleAllPage = useCallback((pageIds: number[]) => {
    setSelectedIds((prev) => {
      const allOnPage = pageIds.length > 0 && pageIds.every((id) => prev.has(id));
      const next = new Set(prev);
      if (allOnPage) {
        pageIds.forEach((id) => next.delete(id));
      } else {
        pageIds.forEach((id) => next.add(id));
      }
      return next;
    });
  }, []);

  const clearSelection = useCallback(() => setSelectedIds(new Set()), []);

  return { selectedIds, toggleSelection, toggleAllPage, clearSelection };
}
