import React from 'react';
import dynamic from 'next/dynamic';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Plus, X } from 'lucide-react';

// recharts lives in the preview chunk (see ChartPreview.tsx).
const ChartPreview = dynamic(() => import('./ChartPreview').then((m) => m.ChartPreview), {
  ssr: false,
  loading: () => <div className="h-64 w-full animate-pulse rounded bg-slate-100" />,
});

const CHART_TYPES = [
  { value: 'bar', label: 'Bar chart' },
  { value: 'line', label: 'Line chart' },
  { value: 'area', label: 'Area chart' },
  { value: 'pie', label: 'Pie chart' },
] as const;

type ChartType = (typeof CHART_TYPES)[number]['value'];

const isChartType = (value: unknown): value is ChartType =>
  CHART_TYPES.some((option) => option.value === value);

export const ChartBlock = ({ data, onChange }: { data: Record<string, any>, onChange: (data: Record<string, any>) => void }) => {
  const chartType: ChartType = isChartType(data.chart_type) ? data.chart_type : 'bar';
  const points: { name: string; value: number }[] = Array.isArray(data.data)
    ? data.data.map((point: any) => ({
        name: typeof point?.name === 'string' ? point.name : '',
        value: Number.isFinite(Number(point?.value)) ? Number(point.value) : 0,
      }))
    : [];

  const commit = (nextPoints: { name: string; value: number }[]) =>
    onChange({ ...data, chart_type: chartType, data: nextPoints });

  const updatePoint = (index: number, patch: Partial<{ name: string; value: number }>) =>
    commit(points.map((point, pointIndex) => (pointIndex === index ? { ...point, ...patch } : point)));

  const addPoint = () => commit([...points, { name: '', value: 0 }]);

  const removePoint = (index: number) =>
    commit(points.length > 1 ? points.filter((_, pointIndex) => pointIndex !== index) : [{ name: '', value: 0 }]);

  return (
    <div className="space-y-3">
      <Select
        value={chartType}
        onValueChange={(value) => onChange({ ...data, chart_type: value as ChartType })}
      >
        <SelectTrigger className="h-8 w-40">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {CHART_TYPES.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <div className="space-y-2">
        {points.map((point, index) => (
          <div key={index} className="flex items-center gap-2">
            <Input
              value={point.name}
              onChange={(event) => updatePoint(index, { name: event.target.value })}
              placeholder={`Label ${index + 1}`}
              aria-label={`Chart label ${index + 1}`}
            />
            <Input
              type="number"
              value={point.value}
              onChange={(event) => updatePoint(index, { value: Number(event.target.value) || 0 })}
              placeholder="0"
              aria-label={`Chart value ${index + 1}`}
              className="w-28"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0"
              onClick={() => removePoint(index)}
              aria-label={`Remove chart point ${index + 1}`}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={addPoint}>
          <Plus className="mr-1 h-4 w-4" /> Add point
        </Button>
      </div>

      <div className="rounded border bg-white p-2">
        <ChartPreview chartType={chartType} data={points} />
      </div>
    </div>
  );
};
