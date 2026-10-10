"use client";

import React, { useState } from "react";
import { examImportApi } from "@/lib/api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FileUp, FileDown, Loader2 } from "lucide-react";

export default function ExamImportExportPage() {
  const [isImporting, setIsImporting] = useState(false);

  const handleExport = async () => {
    try {
      const data = await examImportApi.export({});
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ofijan_exams_${new Date().toISOString()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Exams exported successfully");
    } catch (err) {
      toast.error("Failed to export exams");
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setIsImporting(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        await examImportApi.import(json);
        toast.success("Exam imported successfully");
      } catch (err) {
        toast.error("Failed to import exam");
      } finally {
        setIsImporting(false);
      }
    };
    reader.readAsText(file);
    e.target.value = ''; // Reset input
  };

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">Import / Export Exams</h1>
      <div className="flex gap-4">
        <Button onClick={handleExport}>
          <FileDown className="h-4 w-4 mr-2" />
          Export All Exams
        </Button>
        <label className="cursor-pointer">
          <Button asChild disabled={isImporting}>
            <span>
              {isImporting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <FileUp className="h-4 w-4 mr-2" />}
              Import Exams
            </span>
          </Button>
          <input type="file" className="hidden" accept=".json" onChange={handleImport} />
        </label>
      </div>
    </div>
  );
}
