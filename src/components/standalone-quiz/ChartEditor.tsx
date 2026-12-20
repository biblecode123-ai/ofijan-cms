"use client";

import React from "react";
import { Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CHART_LIMITS, chartColor } from "@/lib/quiz-chart";
import { chartDraftToSpec, chartProblems, type ChartDraft } from "@/lib/standalone-quiz-api";
import { QuizChart } from "./QuizChart";

/** Type in a chart's labels and numbers and see it drawn as students will. */
export function ChartEditor({
  value,
  onChange,
  onRemove,
  disabled,
  idPrefix,
}: {
  value: ChartDraft;
  onChange: (next: ChartDraft) => void;
  onRemove: () => void;
  disabled?: boolean;
  idPrefix: string;
}) {
  const pie = value.type === "pie";
  const series = pie ? value.series.slice(0, 1) : value.series;
  const maxLabels = pie ? CHART_LIMITS.pieSlices : CHART_LIMITS.labels;
  const problems = chartProblems(value);
  const spec = problems.length === 0 ? chartDraftToSpec(value) : null;

  const set = (patch: Partial<ChartDraft>) => onChange({ ...value, ...patch });
  const setLabel = (i: number, text: string) => set({ labels: value.labels.map((l, j) => (j === i ? text : l)) });
  const setValue = (si: number, i: number, text: string) =>
    set({ series: value.series.map((s, j) => (j === si ? { ...s, values: value.labels.map((_, k) => (k === i ? text : s.values[k] ?? "")) } : s)) });
  const addLabel = () => set({ labels: [...value.labels, ""], series: value.series.map((s) => ({ ...s, values: [...s.values, ""] })) });
  const removeLabel = (i: number) =>
    set({ labels: value.labels.filter((_, j) => j !== i), series: value.series.map((s) => ({ ...s, values: s.values.filter((_, j) => j !== i) })) });
  const addSeries = () =>
    set({ series: [...value.series, { name: `Series ${value.series.length + 1}`, values: value.labels.map(() => "") }] });
  const removeSeries = (si: number) => set({ series: value.series.filter((_, j) => j !== si) });

  return (
    <div className="rounded-lg border border-sky-200 bg-sky-50/40 p-3" data-testid="chart-editor">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold">Chart</span>
        <div className="flex rounded-md border bg-background p-0.5" role="group" aria-label="Chart type">
          {(["bar", "line", "pie"] as const).map((t) => (
            <button
              key={t}
              type="button"
              disabled={disabled}
              aria-pressed={value.type === t}
              onClick={() => set({ type: t })}
              className={`rounded px-3 py-1 text-xs font-medium capitalize ${value.type === t ? "bg-[#594fb6] text-white" : "text-slate-600 hover:bg-slate-100"}`}
            >
              {t}
            </button>
          ))}
        </div>
        {!disabled && (
          <Button type="button" variant="ghost" size="sm" className="ml-auto text-red-600" onClick={onRemove}>
            <Trash2 className="mr-1 h-4 w-4" />
            Remove chart
          </Button>
        )}
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        <div>
          <Label htmlFor={`${idPrefix}-title`} className="text-xs">
            Chart title
          </Label>
          <Input id={`${idPrefix}-title`} value={value.title} disabled={disabled} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. Admissions by month" />
        </div>
        {!pie && (
          <>
            <div>
              <Label htmlFor={`${idPrefix}-x`} className="text-xs">
                Bottom axis
              </Label>
              <Input id={`${idPrefix}-x`} value={value.x_label} disabled={disabled} onChange={(e) => set({ x_label: e.target.value })} placeholder="e.g. Month" />
            </div>
            <div>
              <Label htmlFor={`${idPrefix}-y`} className="text-xs">
                Side axis
              </Label>
              <Input id={`${idPrefix}-y`} value={value.y_label} disabled={disabled} onChange={(e) => set({ y_label: e.target.value })} placeholder="e.g. Patients" />
            </div>
          </>
        )}
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="text-sm">
          <thead>
            <tr>
              <th className="px-1 pb-1 text-left text-xs font-medium text-muted-foreground">{pie ? "Slice" : "Label"}</th>
              {series.map((s, si) => (
                <th key={si} className="px-1 pb-1">
                  <div className="flex items-center gap-1">
                    <span aria-hidden className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: chartColor(si) }} />
                    <Input
                      value={s.name}
                      disabled={disabled}
                      aria-label={`Series ${si + 1} name`}
                      className="h-8 min-w-24"
                      onChange={(e) => set({ series: value.series.map((x, j) => (j === si ? { ...x, name: e.target.value } : x)) })}
                    />
                    {!disabled && series.length > 1 && (
                      <Button type="button" variant="ghost" size="icon" className="h-7 w-7" aria-label={`Remove series ${si + 1}`} onClick={() => removeSeries(si)}>
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {value.labels.map((label, i) => (
              <tr key={i}>
                <td className="px-1 py-0.5">
                  <Input value={label} disabled={disabled} aria-label={`Label ${i + 1}`} className="h-8 min-w-28" onChange={(e) => setLabel(i, e.target.value)} />
                </td>
                {series.map((s, si) => (
                  <td key={si} className="px-1 py-0.5">
                    <Input
                      value={s.values[i] ?? ""}
                      disabled={disabled}
                      inputMode="decimal"
                      aria-label={`${s.name || `Series ${si + 1}`} value for ${label || `label ${i + 1}`}`}
                      className="h-8 w-28 text-right tabular-nums"
                      onChange={(e) => setValue(si, i, e.target.value)}
                    />
                  </td>
                ))}
                <td>
                  {!disabled && value.labels.length > 1 && (
                    <Button type="button" variant="ghost" size="icon" className="h-7 w-7" aria-label={`Remove label ${i + 1}`} onClick={() => removeLabel(i)}>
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
        <div className="mt-1 flex flex-wrap gap-1">
          {value.labels.length < maxLabels && (
            <Button type="button" variant="ghost" size="sm" onClick={addLabel}>
              <Plus className="mr-1 h-4 w-4" />
              Add {pie ? "slice" : "label"}
            </Button>
          )}
          {!pie && value.series.length < CHART_LIMITS.series && (
            <Button type="button" variant="ghost" size="sm" onClick={addSeries}>
              <Plus className="mr-1 h-4 w-4" />
              Add series
            </Button>
          )}
        </div>
      )}

      <div className="mt-3 rounded-md border bg-white p-3 text-slate-800">
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Preview</p>
        {spec ? <QuizChart chart={spec} /> : <p className="text-sm text-amber-700">To draw the chart, fix this: {problems[0]}.</p>}
      </div>
    </div>
  );
}

export default ChartEditor;
