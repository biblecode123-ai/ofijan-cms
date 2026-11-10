import React from 'react';
import { RichTextEditor } from '@/components/ui/rich-text-editor';

export const TextBlock = ({ data, onChange }: { data: Record<string, any>, onChange: (data: Record<string, any>) => void }) => {
  return (
    <RichTextEditor
      value={typeof data.content === 'string' ? data.content : ''}
      onChange={(content) => onChange({ ...data, content })}
      ariaLabel="Text block content"
      minHeight={120}
      variant="document"
    />
  );
};
