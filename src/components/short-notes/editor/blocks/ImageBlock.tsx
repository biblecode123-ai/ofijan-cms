import React from 'react';
import { Input } from '@/components/ui/input';
import { ImageIcon } from 'lucide-react';

export const ImageBlock = ({ data, onChange }: { data: Record<string, any>, onChange: (data: Record<string, any>) => void }) => {
  const url = typeof data.url === 'string' ? data.url : '';
  const caption = typeof data.caption === 'string' ? data.caption : '';

  return (
    <div className="space-y-2">
      <Input
        type="url"
        placeholder="Image URL (https://...)"
        aria-label="Image URL"
        value={url}
        onChange={(event) => onChange({ ...data, url: event.target.value })}
      />
      <Input
        type="text"
        placeholder="Caption (optional)"
        aria-label="Image caption"
        value={caption}
        onChange={(event) => onChange({ ...data, caption: event.target.value })}
      />
      {url ? (
        <figure className="space-y-1">
          {/* User-supplied remote URL; next/image needs every host allow-listed. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={caption || 'Lesson image'} className="max-h-72 rounded border object-contain" />
          {caption ? <figcaption className="text-xs text-slate-500">{caption}</figcaption> : null}
        </figure>
      ) : (
        <div className="flex items-center gap-2 rounded border-2 border-dashed border-slate-200 bg-slate-50 p-6 text-sm text-slate-400">
          <ImageIcon className="h-5 w-5" />
          Add an image URL to preview it here.
        </div>
      )}
    </div>
  );
};
