import React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';

/**
 * Simple vertical flow diagram: each entry becomes a node connected by an
 * arrow to the next one. Stored as plain strings so the backend keeps JSON only.
 */
export const DiagramBlock = ({ data, onChange }: { data: Record<string, any>, onChange: (data: Record<string, any>) => void }) => {
  const nodes: string[] = Array.isArray(data.nodes) ? data.nodes.map((node: unknown) => String(node ?? '')) : [''];

  const commit = (next: string[]) => onChange({ ...data, nodes: next });

  const updateNode = (index: number, value: string) => {
    const next = [...nodes];
    next[index] = value;
    commit(next);
  };

  const addNode = () => commit([...nodes, '']);

  const removeNode = (index: number) => {
    const next = nodes.filter((_, i) => i !== index);
    commit(next.length > 0 ? next : ['']);
  };

  const moveNode = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= nodes.length) return;
    const next = [...nodes];
    [next[index], next[target]] = [next[target], next[index]];
    commit(next);
  };

  return (
    <div className="space-y-2">
      <div className="rounded border bg-slate-50 p-3">
        {nodes.map((node, index) => (
          <div key={index}>
            <div className="flex items-center gap-2">
              <span className="w-6 shrink-0 text-center text-xs font-medium text-slate-400">{index + 1}</span>
              <Input
                value={node}
                onChange={(event) => updateNode(index, event.target.value)}
                placeholder={`Step ${index + 1}`}
                aria-label={`Diagram step ${index + 1}`}
                className="bg-white"
              />
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => moveNode(index, -1)}
                  disabled={index === 0}
                  aria-label={`Move step ${index + 1} up`}
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => moveNode(index, 1)}
                  disabled={index === nodes.length - 1}
                  aria-label={`Move step ${index + 1} down`}
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => removeNode(index)}
                  aria-label={`Remove step ${index + 1}`}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
            {index < nodes.length - 1 ? (
              <div className="flex h-6 items-center pl-11 text-slate-400" aria-hidden="true">
                <ArrowDown className="h-4 w-4" />
              </div>
            ) : null}
          </div>
        ))}
      </div>

      <Button type="button" variant="outline" size="sm" onClick={addNode}>
        <Plus className="mr-1 h-4 w-4" /> Add step
      </Button>
    </div>
  );
};
