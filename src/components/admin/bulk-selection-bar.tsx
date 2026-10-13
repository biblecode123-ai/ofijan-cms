"use client";

import React, { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";

export interface BulkFieldOption {
  value: string;
  label: string;
  /** When true, the change summary reads "Clear (...)" and is styled destructive. */
  isClear?: boolean;
}

export interface BulkField {
  key: string;
  label: string;
  /** Value that means "unchanged" — defaults to "keep". */
  keepValue?: string;
  /** Label shown for the unchanged option — defaults to "Don't change". */
  keepLabel?: string;
  options: BulkFieldOption[];
}

export interface BulkSelectionBarProps {
  /** Number of selected rows — the bar renders only when this is > 0. */
  selectedCount: number;
  /** Singular noun for messages, e.g. "exam". */
  noun: string;
  /** Field configuration — each field renders as a "Don't change / pick" Select. */
  fields: BulkField[];
  /** Current value per field key (each should default to the field's keepValue). */
  values: Record<string, string>;
  onValueChange: (key: string, value: string) => void;
  /** Called with the chosen (non-keep) values after the admin confirms. */
  onApply: (values: Record<string, string>) => void;
  /** Clears the selection and resets all fields to keepValue. */
  onClear: () => void;
  /** Optional export handler — renders an "Export" button if provided. */
  onExport?: () => void;
  isApplying?: boolean;
  /**
   * When provided, a destructive "Delete" button is rendered next to Apply.
   * It opens its own confirmation dialog (deletion is irreversible, so it is
   * deliberately kept separate from the Apply gate) and calls this handler
   * once the admin confirms.
   */
  onDelete?: () => void;
  isDeleting?: boolean;
  /** Label for the destructive button — defaults to "Delete selected". */
  deleteLabel?: string;
  /** Visual accent — matches the page's bulk-bar color. */
  tone?: "indigo" | "purple";
  applyLabel?: string;
  /**
   * Overrides how a chosen value renders in the change summary — used when a
   * field's option is a sentinel (e.g. "__set__") and the real text lives in a
   * separate input on the page.
   */
  valueDisplay?: Record<string, string | undefined>;
}

const TONES = {
  indigo: {
    bar: "bg-indigo-50 border-indigo-200",
    text: "text-indigo-700",
    hint: "text-indigo-500",
    label: "text-indigo-700",
  },
  purple: {
    bar: "bg-purple-50 border-purple-200",
    text: "text-purple-700",
    hint: "text-purple-500",
    label: "text-purple-700",
  },
} as const;

/**
 * Radix Select throws "A <Select.Item /> must have a value prop that is not an
 * empty string" (and crashes the page's error boundary) if any <SelectItem />
 * is rendered with value="". Drop such options defensively — page configs
 * should use a non-empty sentinel (e.g. "__clear__") instead of "".
 */
function sanitizeOptions(field: BulkField): BulkFieldOption[] {
  return field.options.filter((opt) => {
    if (opt.value === "") {
      console.warn(
        `[BulkSelectionBar] Option "${opt.label}" for field "${field.key}" has an empty value and was skipped. Use a non-empty sentinel like "__clear__".`
      );
      return false;
    }
    return true;
  });
}

/**
 * Reusable bulk-editor bar shared by the exams and departments admin pages.
 * Renders the selected-count header, one Select per configured field (each
 * defaulting to "Don't change"), an Apply button that opens a confirmation
 * dialog listing the exact pending changes, and a Clear button.
 */
export function BulkSelectionBar({
  selectedCount,
  noun,
  fields,
  values,
  onValueChange,
  onApply,
  onClear,
  onExport,
  isApplying = false,
  onDelete,
  isDeleting = false,
  deleteLabel = "Delete selected",
  tone = "indigo",
  applyLabel = "Apply Changes",
  valueDisplay,
}: BulkSelectionBarProps) {
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const t = TONES[tone];

  const hasChanges = useMemo(
    () =>
      fields.some((f) => {
        const keep = f.keepValue ?? "keep";
        return (values[f.key] ?? keep) !== keep;
      }),
    [fields, values]
  );

  // Human-readable summary of exactly what will change, e.g. "Department: Set
  // to Computer Science" / "Department: Clear (set to no department)". Shown in
  // the confirm dialog so the admin can verify before applying.
  const changeSummary = useMemo(() => {
    const lines: { text: string; destructive: boolean }[] = [];
    for (const field of fields) {
      const keep = field.keepValue ?? "keep";
      const value = values[field.key];
      if (value === undefined || value === keep) continue;
      const opt = field.options.find((o) => o.value === value);
      if (opt?.isClear) {
        lines.push({ text: `${field.label}: Clear`, destructive: true });
      } else {
        const display = valueDisplay?.[field.key] ?? opt?.label ?? value;
        lines.push({
          text: `${field.label}: Set to ${display}`,
          destructive: false,
        });
      }
    }
    return lines;
  }, [fields, values, valueDisplay]);

  if (selectedCount === 0) return null;

  const handleConfirm = () => {
    setIsConfirmOpen(false);
    onApply(values);
  };

  return (
    <>
      <div className={`p-4 rounded-lg border space-y-3 ${t.bar}`}>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <span className={`text-sm font-semibold ${t.text}`}>
            {selectedCount} {noun}(s) selected
          </span>
          <span className={`text-xs ${t.hint}`}>
            Fields left on &ldquo;Don&rsquo;t change&rdquo; are left untouched.
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {fields.map((field) => {
            const keep = field.keepValue ?? "keep";
            const selected = values[field.key] ?? keep;
            const options = sanitizeOptions(field);
            // Radix Select rejects a controlled value of "" — fall back to the
            // keep option so the placeholder renders instead of throwing.
            const safeValue = selected === "" ? keep : selected;
            return (
              <div key={field.key} className="space-y-1">
                <Label className={`text-xs font-medium ${t.label}`}>{field.label}</Label>
                <Select value={safeValue} onValueChange={(v) => onValueChange(field.key, v)}>
                  <SelectTrigger className="w-full bg-white">
                    <SelectValue placeholder={field.keepLabel ?? "Don't change"} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={keep}>{field.keepLabel ?? "Don't change"}</SelectItem>
                    {options.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          <Button
            size="sm"
            onClick={() => setIsConfirmOpen(true)}
            disabled={isApplying || !hasChanges}
          >
            {isApplying ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Updating...
              </>
            ) : (
              applyLabel
            )}
          </Button>
          <Button size="sm" variant="outline" onClick={onClear}>
            Clear
          </Button>
          {onExport && (
            <Button size="sm" variant="outline" onClick={onExport}>
              Export Questions
            </Button>
          )}
          {onDelete && (
            <Button
              size="sm"
              variant="destructive"
              onClick={() => setIsDeleteConfirmOpen(true)}
              disabled={isApplying || isDeleting}
            >
              {isDeleting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4 mr-2" />
                  {deleteLabel}
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {/* Destructive gate — bulk delete is irreversible, so it gets its own
          confirmation and never shares the Apply dialog. */}
      {onDelete && (
        <Dialog open={isDeleteConfirmOpen} onOpenChange={setIsDeleteConfirmOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-red-500" />
                Delete {selectedCount} {noun}(s)?
              </DialogTitle>
              <DialogDescription>
                This permanently deletes {selectedCount} {noun}(s) — including their questions and
                attempts where the backend cascades. This cannot be undone.
              </DialogDescription>
            </DialogHeader>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setIsDeleteConfirmOpen(false)}
                disabled={isDeleting}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                disabled={isDeleting}
                onClick={() => {
                  setIsDeleteConfirmOpen(false);
                  onDelete();
                }}
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  `Delete ${selectedCount} ${noun}(s)`
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Confirmation gate — undo safeguard against mis-clicks */}
      <Dialog open={isConfirmOpen} onOpenChange={setIsConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Apply bulk changes?
            </DialogTitle>
            <DialogDescription>
              This will update {selectedCount} {noun}(s). Review the exact changes below before
              confirming — this cannot be undone.
            </DialogDescription>
          </DialogHeader>

          {changeSummary.length > 0 ? (
            <div className="space-y-2 py-2">
              {changeSummary.map((line, i) => (
                <div
                  key={i}
                  className={`flex items-start gap-2 rounded-md border px-3 py-2 text-sm ${
                    line.destructive
                      ? "border-red-200 bg-red-50 text-red-900"
                      : "border-amber-200 bg-amber-50 text-amber-900"
                  }`}
                >
                  <AlertTriangle
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      line.destructive ? "text-red-500" : "text-amber-500"
                    }`}
                  />
                  <span className="font-medium">{line.text}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500 py-2">No changes selected.</p>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsConfirmOpen(false)}
              disabled={isApplying}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={isApplying || changeSummary.length === 0}
              onClick={handleConfirm}
            >
              {isApplying ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Updating...
                </>
              ) : (
                "Confirm & Apply"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
