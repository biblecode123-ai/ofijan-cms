import React from 'react';
import { Input } from '@/components/ui/input';
import { Video } from 'lucide-react';
import { youtubeId } from './youtube';

export const VideoBlock = ({ data, onChange }: { data: Record<string, any>, onChange: (data: Record<string, any>) => void }) => {
  const url = typeof data.url === 'string' ? data.url : '';
  const caption = typeof data.caption === 'string' ? data.caption : '';
  const id = youtubeId(url);
  const isFile = /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(url);

  return (
    <div className="space-y-2">
      <Input
        type="url"
        placeholder="YouTube URL or direct video file link"
        aria-label="Video URL"
        value={url}
        onChange={(event) => onChange({ ...data, url: event.target.value })}
      />
      <Input
        type="text"
        placeholder="Caption (optional)"
        aria-label="Video caption"
        value={caption}
        onChange={(event) => onChange({ ...data, caption: event.target.value })}
      />

      {id ? (
        <div className="aspect-video w-full overflow-hidden rounded border bg-slate-950">
          <iframe
            src={`https://www.youtube.com/embed/${id}`}
            title={caption || 'Lesson video'}
            className="h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      ) : isFile ? (
        <video src={url} controls className="max-h-72 w-full rounded border bg-slate-950" />
      ) : (
        <div className="flex items-center gap-2 rounded border-2 border-dashed border-slate-200 bg-slate-50 p-6 text-sm text-slate-400">
          <Video className="h-5 w-5" />
          Paste a YouTube link or a direct .mp4/.webm link to preview the video.
        </div>
      )}
      {caption ? <p className="text-xs text-slate-500">{caption}</p> : null}
    </div>
  );
};
