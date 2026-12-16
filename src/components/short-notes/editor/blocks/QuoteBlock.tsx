import React from 'react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

export const QuoteBlock = ({ data, onChange }: { data: Record<string, any>, onChange: (data: Record<string, any>) => void }) => {
  const content = typeof data.content === 'string' ? data.content : '';
  const attribution = typeof data.attribution === 'string' ? data.attribution : '';

  return (
    <div className="space-y-2 border-l-4 border-slate-300 pl-4">
      <Textarea
        value={content}
        onChange={(event) => onChange({ ...data, content: event.target.value })}
        placeholder="Quote text"
        aria-label="Quote text"
        className="resize-none italic"
        rows={3}
      />
      <Input
        value={attribution}
        onChange={(event) => onChange({ ...data, attribution: event.target.value })}
        placeholder="Attribution (optional)"
        aria-label="Quote attribution"
      />
    </div>
  );
};
