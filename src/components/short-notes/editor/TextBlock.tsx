
import React from 'react';
import { RichTextEditor } from '@/components/ui/rich-text-editor';

export const TextBlock = ({ data, onChange }: { data: { content: string }, onChange: (data: any) => void }) => {
  return (
    <RichTextEditor
      value={data.content}
      onChange={(content) => onChange({ ...data, content })}
      placeholder="Write your text here..."
      minHeight={150}
    />
  );
};
