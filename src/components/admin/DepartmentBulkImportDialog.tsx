"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FileUp, FileJson, ListTree, RefreshCw, BookOpenCheck, GitBranch } from "lucide-react";
import { DepartmentExamImportDialog } from "@/components/admin/DepartmentExamImportDialog";
import { DepartmentQuestionImportDialog } from "@/components/admin/DepartmentQuestionImportDialog";
import { DepartmentCurriculumMappingDialog } from "@/components/admin/DepartmentCurriculumMappingDialog";

interface DepartmentOption { id: number; name: string; }
type ImportMode = "update" | "questions" | "mapping" | null;

interface Props {
  department: DepartmentOption | null;
  departments: DepartmentOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported?: () => void;
}

/**
 * Single entry point for all department-level bulk data workflows.
 * The specialized dialogs remain isolated so their distinct safety rules,
 * API contracts, previews and undo behavior are preserved.
 */
export function DepartmentBulkImportDialog({ department, departments, open, onOpenChange, onImported }: Props) {
  const [mode, setMode] = useState<ImportMode>(null);

  const closeMode = (next: boolean) => {
    if (!next) setMode(null);
  };

  const choose = (next: Exclude<ImportMode, null>) => {
    setMode(next);
    onOpenChange(false);
  };

  return (
    <>
      <Dialog open={open && mode === null} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileUp className="h-5 w-5 text-[#594fb6]" />
              Bulk import — {department?.name ?? "Department"}
            </DialogTitle>
            <DialogDescription>
              Choose what you want to import or update. Each workflow validates the file before making changes.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 py-2">
            <Button type="button" variant="outline" className="h-auto justify-start gap-3 p-4 text-left whitespace-normal" onClick={() => choose("questions")}>
              <FileJson className="h-5 w-5 shrink-0 text-emerald-600" />
              <span className="grid gap-1">
                <span className="font-semibold">Import question bank</span>
                <span className="text-xs font-normal text-muted-foreground">Bulk-create questions or update existing questions using create-only, update-existing or upsert.</span>
              </span>
            </Button>
            <Button type="button" variant="outline" className="h-auto justify-start gap-3 p-4 text-left whitespace-normal" onClick={() => choose("update")}>
              <RefreshCw className="h-5 w-5 shrink-0 text-[#594fb6]" />
              <span className="grid gap-1">
                <span className="font-semibold">Update existing exams</span>
                <span className="text-xs font-normal text-muted-foreground">Synchronize corrected exam and question records using their existing database IDs. Does not create new records.</span>
              </span>
            </Button>
            <Button type="button" variant="outline" className="h-auto justify-start gap-3 p-4 text-left whitespace-normal" onClick={() => choose("mapping")}>
              <ListTree className="h-5 w-5 shrink-0 text-amber-600" />
              <span className="grid gap-1">
                <span className="font-semibold">Map questions to curriculum</span>
                <span className="text-xs font-normal text-muted-foreground">Export curriculum IDs, validate question mappings, apply changes and undo a mapping batch.</span>
              </span>
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {mode === "update" && (
        <DepartmentExamImportDialog
          department={department}
          open
          onOpenChange={closeMode}
          onImported={onImported}
        />
      )}
      {mode === "questions" && (
        <DepartmentQuestionImportDialog
          department={department}
          departments={departments}
          open
          onOpenChange={closeMode}
          onImported={onImported}
        />
      )}
      {mode === "mapping" && (
        <DepartmentCurriculumMappingDialog
          department={department}
          open
          onOpenChange={closeMode}
          onApplied={onImported}
        />
      )}
    </>
  );
}
