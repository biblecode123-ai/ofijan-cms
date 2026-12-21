"use client";

import React from "react";
import { Input } from "@/components/ui/input";
import { defaultDateRange } from "@/lib/ads-system/format";
import type { DateRange } from "@/lib/ads-system/types";

const PRESETS = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
];

export function DateRangeFilter({ value, onChange }: { value: DateRange; onChange: (range: DateRange) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor="range-from">
        From
      </label>
      <Input
        id="range-from"
        type="date"
        className="h-9 w-[150px]"
        value={value.from}
        max={value.to}
        onChange={(e) => e.target.value && onChange({ ...value, from: e.target.value })}
      />
      <span className="text-sm text-muted-foreground">to</span>
      <label className="sr-only" htmlFor="range-to">
        To
      </label>
      <Input
        id="range-to"
        type="date"
        className="h-9 w-[150px]"
        value={value.to}
        min={value.from}
        onChange={(e) => e.target.value && onChange({ ...value, to: e.target.value })}
      />
      <div className="flex gap-1">
        {PRESETS.map((p) => (
          <button
            key={p.days}
            type="button"
            className="rounded-md border px-2 py-1 text-xs hover:bg-slate-50 dark:hover:bg-slate-800"
            onClick={() => onChange(defaultDateRange(p.days))}
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}
