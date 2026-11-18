"use client";

import React, { useState } from "react";
import { examImportApi } from "@/lib/api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FileUp, FileDown, Loader2, AlertTriangle, CheckCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function ExamImportExportPage() {
  const [isImporting, setIsImporting] = useState(false);
  const [preview, setPreview] = useState<any>(null);
  const [jsonData, setJsonData] = useState<any>(null);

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

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        setJsonData(json);
        setIsImporting(true);
        const previewData = await examImportApi.previewUpdate(json);
        setPreview(previewData);
      } catch (err) {
        toast.error("Invalid JSON file");
      } finally {
        setIsImporting(false);
      }
    };
    reader.readAsText(file);
    e.target.value = ''; // Reset input
  };

  const handleApply = async () => {
    setIsImporting(true);
    try {
      await examImportApi.import(jsonData);
      toast.success("Exam synchronized successfully");
      setPreview(null);
      setJsonData(null);
    } catch (err) {
      toast.error("Failed to synchronize exams");
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">Exam JSON Manager</h1>
      
      <div className="flex gap-4">
        <Button onClick={handleExport}>
          <FileDown className="h-4 w-4 mr-2" />
          Export All Exams
        </Button>
        <label className="cursor-pointer">
          <Button asChild disabled={isImporting}>
            <span>
              {isImporting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <FileUp className="h-4 w-4 mr-2" />}
              Upload & Preview JSON
            </span>
          </Button>
          <input type="file" className="hidden" accept=".json" onChange={handleFileChange} />
        </label>
      </div>

      {preview && (
        <Card>
          <CardHeader>
            <CardTitle>Preview Changes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div className="p-4 bg-muted rounded-md text-center">
                <div className="text-2xl font-bold">{preview.exams_detected}</div>
                <div className="text-sm text-muted-foreground">Exams Detected</div>
              </div>
              <div className="p-4 bg-muted rounded-md text-center">
                <div className="text-2xl font-bold text-yellow-600">{preview.questions_to_update}</div>
                <div className="text-sm text-muted-foreground">Questions to Update</div>
              </div>
              <div className="p-4 bg-muted rounded-md text-center">
                <div className="text-2xl font-bold text-green-600">{preview.questions_to_create}</div>
                <div className="text-sm text-muted-foreground">Questions to Create</div>
              </div>
            </div>
            
            <div className="flex gap-4 pt-4">
              <Button variant="outline" onClick={() => { setPreview(null); setJsonData(null); }}>Cancel</Button>
              <Button onClick={handleApply} disabled={isImporting}>
                {isImporting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CheckCircle className="h-4 w-4 mr-2" />}
                Confirm & Apply Synchronization
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
