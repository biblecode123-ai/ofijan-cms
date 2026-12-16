import React from 'react';
import MathText from '@/components/ui/math-text';
import { Textarea } from '@/components/ui/textarea';

export const EquationBlock = ({ data, onChange }: { data: Record<string, any>, onChange: (data: Record<string, any>) => void }) => {
  const latex = typeof data.latex === 'string' ? data.latex : '';

  return (
    <div className="space-y-2">
      <Textarea
        value={latex}
        onChange={(event) => onChange({ ...data, latex: event.target.value })}
        placeholder="LaTeX, e.g. \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}"
        aria-label="LaTeX equation"
        spellCheck={false}
        rows={3}
        className="sn-formula-input font-mono text-sm"
      />
      <div className="min-h-[56px] overflow-x-auto rounded border bg-slate-50 p-3">
        {latex.trim() ? (
          <MathText as="div" className="text-center text-slate-900">
            {`$$${latex}$$`}
          </MathText>
        ) : (
          <p className="text-center text-xs text-slate-400">Equation preview</p>
        )}
      </div>
    </div>
  );
};
