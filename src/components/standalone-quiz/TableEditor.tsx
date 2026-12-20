"use client";

import React from "react";
import { Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CHART_LIMITS } from "@/lib/quiz-chart";
import type { TableDraft } from "@/lib/standalone-quiz-api";

/** A small data table: a header row and up to 30 rows of 8 columns. */
export function TableEditor({
  value,
  onChange,
  onRemove,
  disabled,
}: {
  value: TableDraft;
  onChange: (next: TableDraft) => void;
  onRemove: () => void;
  disabled?: boolean;
}) {
  const columns = value.headers.length;
  const set = (patch: Partial<TableDraft>) => onChange({ ...value, ...patch });
  const setCell = (ri: number, ci: number, text: string) =>
    set({ rows: value.rows.map((r, i) => (i === ri ? r.map((c, j) => (j === ci ? text : c)) : r)) });

  return (
    <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3" data-testid="table-editor">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold">Table</span>
        <Input
          value={value.caption}
          disabled={disabled}
          placeholder="Caption (optional)"
          aria-label="Table caption"
          className="h-8 max-w-xs"
          onChange={(e) => set({ caption: e.target.value })}
        />
        {!disabled && (
          <Button type="button" variant="ghost" size="sm" className="ml-auto text-red-600" onClick={onRemove}>
            <Trash2 className="mr-1 h-4 w-4" />
            Remove table
          </Button>
        )}
      </div>
      <div className="overflow-x-auto">
        <table className="text-sm">
          <thead>
            <tr>
              {value.headers.map((h, ci) => (
                <th key={ci} className="px-1 pb-1">
                  <div className="flex items-center gap-0.5">
                    <Input
                      value={h}
                      disabled={disabled}
                      placeholder={`Column ${ci + 1}`}
                      aria-label={`Column ${ci + 1} heading`}
                      className="h-8 min-w-24 font-semibold"
                      onChange={(e) => set({ headers: value.headers.map((x, j) => (j === ci ? e.target.value : x)) })}
                    />
                    {!disabled && columns > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        aria-label={`Remove column ${ci + 1}`}
                        onClick={() => set({ headers: value.headers.filter((_, j) => j !== ci), rows: value.rows.map((r) => r.filter((_, j) => j !== ci)) })}
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {value.rows.map((row, ri) => (
              <tr key={ri}>
                {row.map((cell, ci) => (
                  <td key={ci} className="px-1 py-0.5">
                    <Input value={cell} disabled={disabled} aria-label={`Row ${ri + 1} column ${ci + 1}`} className="h-8 min-w-24" onChange={(e) => setCell(ri, ci, e.target.value)} />
                  </td>
                ))}
                <td>
                  {!disabled && value.rows.length > 1 && (
                    <Button type="button" variant="ghost" size="icon" className="h-7 w-7" aria-label={`Remove row ${ri + 1}`} onClick={() => set({ rows: value.rows.filter((_, i) => i !== ri) })}>
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!disabled && (
        <div className="mt-1 flex gap-1">
          {value.rows.length < CHART_LIMITS.tableRows && (
            <Button type="button" variant="ghost" size="sm" onClick={() => set({ rows: [...value.rows, Array(columns).fill("")] })}>
              <Plus className="mr-1 h-4 w-4" />
              Add row
            </Button>
          )}
          {columns < CHART_LIMITS.tableColumns && (
            <Button type="button" variant="ghost" size="sm" onClick={() => set({ headers: [...value.headers, ""], rows: value.rows.map((r) => [...r, ""]) })}>
              <Plus className="mr-1 h-4 w-4" />
              Add column
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

export default TableEditor;
