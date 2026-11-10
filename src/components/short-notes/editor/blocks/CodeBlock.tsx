import React from 'react';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const LANGUAGES = [
  'javascript',
  'typescript',
  'python',
  'java',
  'c',
  'cpp',
  'csharp',
  'php',
  'sql',
  'html',
  'css',
  'bash',
  'text',
];

export const CodeBlock = ({ data, onChange }: { data: Record<string, any>, onChange: (data: Record<string, any>) => void }) => {
  const language = typeof data.language === 'string' ? data.language : 'text';
  const code = typeof data.code === 'string' ? data.code : '';

  return (
    <div className="space-y-2">
      <Select value={language} onValueChange={(value) => onChange({ ...data, language: value })}>
        <SelectTrigger className="h-8 w-40">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {LANGUAGES.map((lang) => (
            <SelectItem key={lang} value={lang}>
              {lang}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Textarea
        value={code}
        onChange={(event) => onChange({ ...data, code: event.target.value })}
        placeholder="Paste or write code..."
        aria-label="Code"
        spellCheck={false}
        rows={6}
        className="sn-code-input rounded-md bg-slate-950 font-mono text-sm text-slate-100 placeholder:text-slate-500"
      />
    </div>
  );
};
