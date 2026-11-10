import React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const HEADING_CLASSES: Record<string, string> = {
  '1': 'text-2xl font-bold',
  '2': 'text-xl font-bold',
  '3': 'text-lg font-semibold',
  '4': 'text-base font-semibold',
};

export const HeadingBlock = ({ data, onChange }: { data: Record<string, any>, onChange: (data: Record<string, any>) => void }) => {
  const level = String(data.level ?? 2);
  const content = typeof data.content === 'string' ? data.content : '';

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Label className="text-xs text-slate-500">Heading level</Label>
        <Select value={level} onValueChange={(value) => onChange({ ...data, level: Number(value) })}>
          <SelectTrigger className="h-8 w-24">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="1">H1</SelectItem>
            <SelectItem value="2">H2</SelectItem>
            <SelectItem value="3">H3</SelectItem>
            <SelectItem value="4">H4</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <Input
        value={content}
        onChange={(event) => onChange({ ...data, content: event.target.value })}
        placeholder="Section heading"
        aria-label="Heading text"
        className={HEADING_CLASSES[level] ?? HEADING_CLASSES['2']}
      />
    </div>
  );
};
