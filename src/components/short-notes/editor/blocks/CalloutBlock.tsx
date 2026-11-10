import React from 'react';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const CALLOUT_STYLES: Record<string, { wrapper: string; label: string }> = {
  info: { wrapper: 'border-blue-500 bg-blue-50', label: 'Info' },
  warning: { wrapper: 'border-amber-500 bg-amber-50', label: 'Warning' },
  important: { wrapper: 'border-rose-500 bg-rose-50', label: 'Important' },
  tip: { wrapper: 'border-emerald-500 bg-emerald-50', label: 'Tip' },
};

export const CalloutBlock = ({ data, onChange }: { data: Record<string, any>, onChange: (data: Record<string, any>) => void }) => {
  const type = typeof data.type === 'string' && CALLOUT_STYLES[data.type] ? data.type : 'info';
  const content = typeof data.content === 'string' ? data.content : '';
  const style = CALLOUT_STYLES[type];

  return (
    <div className={`space-y-2 border-l-4 p-3 ${style.wrapper}`}>
      <Select value={type} onValueChange={(value) => onChange({ ...data, type: value })}>
        <SelectTrigger className="h-8 w-40 bg-white">
          <SelectValue placeholder="Select type" />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(CALLOUT_STYLES).map(([value, meta]) => (
            <SelectItem key={value} value={value}>
              {meta.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Textarea
        placeholder="Callout content..."
        aria-label="Callout content"
        className="resize-none bg-white"
        rows={3}
        value={content}
        onChange={(event) => onChange({ ...data, content: event.target.value })}
      />
    </div>
  );
};
