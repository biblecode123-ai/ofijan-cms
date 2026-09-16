"use client";

import React, { useState, useEffect } from "react";
import { instructionApi, type Instruction } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Trash2, GripVertical, Save, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";

interface InstructionManagerProps {
  contextType: "global" | "exam" | "passage" | "group" | "question";
  contextId?: number;
  onUpdate?: () => void;
}

export function InstructionManager({ contextType, contextId, onUpdate }: InstructionManagerProps) {
  const [instructions, setInstructions] = useState<Instruction[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newContent, setNewContent] = useState("");

  const fetchInstructions = async () => {
    if (contextType !== 'global' && !contextId) return;
    
    try {
      setLoading(true);
      const fullType = contextType === 'global' ? contextType : contextType === 'group' ? `App\\Models\\QuestionGroup` : `App\\Models\\${contextType.charAt(0).toUpperCase() + contextType.slice(1)}`;
      const data = await instructionApi.getAll(fullType, contextId);
      setInstructions(data || []);
    } catch (err) {
      console.error("Failed to fetch instructions:", err);
      toast.error("Failed to load instructions");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInstructions();
  }, [contextType, contextId]);

  const handleAdd = async () => {
    if (!newContent.trim()) return;

    try {
      setSaving(true);
      await instructionApi.create({
        content: newContent,
        type: contextType,
        context_type: contextType === 'global' ? null : contextType === 'group' ? `App\\Models\\QuestionGroup` : `App\\Models\\${contextType.charAt(0).toUpperCase() + contextType.slice(1)}`,
        context_id: contextId,
        order_index: instructions.length,
        is_active: true
      });
      setNewContent("");
      fetchInstructions();
      onUpdate?.();
      toast.success("Instruction added");
    } catch (err) {
      toast.error("Failed to add instruction");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await instructionApi.delete(id);
      setInstructions(prev => prev.filter(i => i.id !== id));
      onUpdate?.();
      toast.success("Instruction deleted");
    } catch (err) {
      toast.error("Failed to delete instruction");
    }
  };

  return (
    <div className="space-y-4 border rounded-lg p-4 bg-slate-50/50">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-700 flex items-center gap-2">
          Instructions ({contextType})
        </h3>
        {loading && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
      </div>

      <div className="space-y-2">
        {instructions.map((ins, idx) => (
          <div key={ins.id} className="flex items-start gap-2 bg-white p-2 rounded border shadow-sm group">
            <div className="mt-1 text-slate-300">
              <GripVertical className="h-4 w-4" />
            </div>
            <div className="flex-1 text-sm text-slate-600">
              {ins.content}
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
              onClick={() => handleDelete(ins.id)}
            >
              <Trash2 className="h-3 w-3" />
            </Button>
          </div>
        ))}

        {instructions.length === 0 && !loading && (
          <p className="text-xs text-slate-400 italic text-center py-2">
            No instructions added yet.
          </p>
        )}
      </div>

      <div className="pt-2 flex gap-2">
        <Textarea
          placeholder="Type instruction content..."
          value={newContent}
          onChange={(e) => setNewContent(e.target.value)}
          className="text-sm min-h-[60px]"
        />
        <Button 
          size="sm" 
          onClick={handleAdd} 
          disabled={saving || !newContent.trim()}
          className="self-end"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Add
        </Button>
      </div>
    </div>
  );
}
