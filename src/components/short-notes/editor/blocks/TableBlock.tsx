import React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plus, X } from 'lucide-react';

const parseTable = (data: Record<string, any>) => {
  const headers: string[] = Array.isArray(data.headers)
    ? data.headers.map((header: unknown) => String(header ?? ''))
    : ['Column 1', 'Column 2'];
  const rows: string[][] = Array.isArray(data.rows)
    ? data.rows.map((row: unknown) =>
        Array.isArray(row)
          ? row.map((cell) => String(cell ?? ''))
          : headers.map(() => '')
      )
    : [headers.map(() => '')];
  return { headers, rows };
};

export const TableBlock = ({ data, onChange }: { data: Record<string, any>, onChange: (data: Record<string, any>) => void }) => {
  const { headers, rows } = parseTable(data);

  const commit = (nextHeaders: string[], nextRows: string[][]) =>
    onChange({ ...data, headers: nextHeaders, rows: nextRows });

  const updateHeader = (column: number, value: string) => {
    const next = [...headers];
    next[column] = value;
    commit(next, rows);
  };

  const updateCell = (row: number, column: number, value: string) => {
    const next = rows.map((cells, rowIndex) =>
      rowIndex === row ? cells.map((cell, columnIndex) => (columnIndex === column ? value : cell)) : cells
    );
    commit(headers, next);
  };

  const addRow = () => commit(headers, [...rows, headers.map(() => '')]);

  const removeRow = (row: number) =>
    commit(headers, rows.length > 1 ? rows.filter((_, index) => index !== row) : [headers.map(() => '')]);

  const addColumn = () =>
    commit([...headers, `Column ${headers.length + 1}`], rows.map((cells) => [...cells, '']));

  const removeColumn = (column: number) => {
    if (headers.length <= 1) return;
    commit(
      headers.filter((_, index) => index !== column),
      rows.map((cells) => cells.filter((_, index) => index !== column))
    );
  };

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded border">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50">
              {headers.map((header, column) => (
                <th key={column} className="border-b p-1 align-middle">
                  <div className="flex items-center gap-1">
                    <Input
                      value={header}
                      onChange={(event) => updateHeader(column, event.target.value)}
                      placeholder={`Column ${column + 1}`}
                      aria-label={`Column ${column + 1} header`}
                      className="h-8 border-0 bg-transparent font-semibold shadow-none focus-visible:ring-0"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 shrink-0"
                      onClick={() => removeColumn(column)}
                      disabled={headers.length <= 1}
                      aria-label={`Remove column ${column + 1}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </th>
              ))}
              <th className="w-8 border-b" />
            </tr>
          </thead>
          <tbody>
            {rows.map((cells, row) => (
              <tr key={row}>
                {headers.map((_, column) => (
                  <td key={column} className="border-b p-1">
                    <Input
                      value={cells[column] ?? ''}
                      onChange={(event) => updateCell(row, column, event.target.value)}
                      aria-label={`Row ${row + 1}, column ${column + 1}`}
                      className="h-8 border-0 bg-transparent shadow-none focus-visible:ring-0"
                    />
                  </td>
                ))}
                <td className="border-b p-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => removeRow(row)}
                    aria-label={`Remove row ${row + 1}`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex gap-2">
        <Button type="button" variant="outline" size="sm" onClick={addRow}>
          <Plus className="mr-1 h-4 w-4" /> Row
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={addColumn}>
          <Plus className="mr-1 h-4 w-4" /> Column
        </Button>
      </div>
    </div>
  );
};
