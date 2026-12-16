import React from 'react';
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

export const ListBlock = ({ data, onChange }: { data: Record<string, any>, onChange: (data: Record<string, any>) => void }) => {
  const style = data.style === 'numbered' ? 'numbered' : 'bullet';
  const items: string[] = Array.isArray(data.items) ? data.items : [''];

  const updateItem = (index: number, value: string) => {
    const next = [...items];
    next[index] = value;
    onChange({ ...data, items: next });
  };

  const addItem = () => onChange({ ...data, items: [...items, ''] });

  const removeItem = (index: number) => {
    const next = items.filter((_, i) => i !== index);
    onChange({ ...data, items: next.length > 0 ? next : [''] });
  };

  return (
    <div className="space-y-2">
      <Select value={style} onValueChange={(value) => onChange({ ...data, style: value })}>
        <SelectTrigger className="h-8 w-40">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="bullet">Bullet list</SelectItem>
          <SelectItem value="numbered">Numbered list</SelectItem>
        </SelectContent>
      </Select>

      <div className="space-y-2">
        {items.map((item, index) => (
          <div key={index} className="flex items-center gap-2">
            <span className="w-6 shrink-0 text-right text-sm text-slate-500">
              {style === 'numbered' ? `${index + 1}.` : '•'}
            </span>
            <Input
              value={item}
              onChange={(event) => updateItem(index, event.target.value)}
              placeholder={`List item ${index + 1}`}
              aria-label={`List item ${index + 1}`}
            />
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-8 w-8 shrink-0"
              onClick={() => removeItem(index)}
              aria-label={`Remove list item ${index + 1}`}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        ))}
      </div>

      <Button type="button" variant="outline" size="sm" onClick={addItem}>
        <Plus className="mr-1 h-4 w-4" /> Add item
      </Button>
    </div>
  );
};
