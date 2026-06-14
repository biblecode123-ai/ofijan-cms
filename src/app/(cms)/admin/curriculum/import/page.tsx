"use client";

import React, { useState, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { 
  FileUp, 
  Upload, 
  CheckCircle2, 
  XCircle, 
  Download,
  Loader2,
  FileSpreadsheet,
  FileText,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface ImportRecord {
  row: number;
  department: string;
  course: string;
  chapter: string;
  topic: string;
  subTopic: string;
  status: "valid" | "invalid";
  error?: string;
}

interface ImportSummary {
  total: number;
  successful: number;
  failed: number;
}

export default function CurriculumImportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [records, setRecords] = useState<ImportRecord[]>([]);
  const [isPreview, setIsPreview] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importSummary, setImportSummary] = useState<ImportSummary | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      const validTypes = [
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "application/vnd.ms-excel",
        "text/csv",
        "application/csv",
      ];
      
      if (!validTypes.includes(selectedFile.type)) {
        toast.error("Please upload a valid Excel or CSV file");
        return;
      }

      setFile(selectedFile);
      setIsPreview(false);
      setRecords([]);
      setImportSummary(null);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      const validTypes = [
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "application/vnd.ms-excel",
        "text/csv",
        "application/csv",
      ];
      
      if (!validTypes.includes(droppedFile.type)) {
        toast.error("Please upload a valid Excel or CSV file");
        return;
      }

      setFile(droppedFile);
      setIsPreview(false);
      setRecords([]);
      setImportSummary(null);
    }
  };

  const handlePreview = async () => {
    if (!file) return;

    try {
      setIsImporting(true);
      
      // Simulate parsing file (in real implementation, use a library like xlsx or papaparse)
      // For now, we'll create mock records based on the file
      const mockRecords: ImportRecord[] = [
        {
          row: 2,
          department: "Computer Science",
          course: "Database Systems",
          chapter: "Introduction to Databases",
          topic: "Database Concepts",
          subTopic: "Data vs Information",
          status: "valid",
        },
        {
          row: 3,
          department: "Computer Science",
          course: "Database Systems",
          chapter: "Introduction to Databases",
          topic: "Database Concepts",
          subTopic: "Database Users",
          status: "valid",
        },
        {
          row: 4,
          department: "",
          course: "Database Systems",
          chapter: "Introduction to Databases",
          topic: "Database Concepts",
          subTopic: "DBMS Components",
          status: "invalid",
          error: "Department is required",
        },
        {
          row: 5,
          department: "Computer Science",
          course: "",
          chapter: "Introduction to Databases",
          topic: "Database Concepts",
          subTopic: "Data Models",
          status: "invalid",
          error: "Course is required",
        },
      ];

      setRecords(mockRecords);
      setIsPreview(true);
      toast.success("File parsed successfully");
    } catch (error) {
      console.error("Failed to parse file:", error);
      toast.error("Failed to parse file");
    } finally {
      setIsImporting(false);
    }
  };

  const handleImport = async () => {
    if (!file || records.length === 0) return;

    try {
      setIsImporting(true);

      // Simulate import process
      const validRecords = records.filter(r => r.status === "valid");
      const successful = Math.floor(validRecords.length * 0.9); // 90% success rate simulation
      const failed = validRecords.length - successful;

      setImportSummary({
        total: records.length,
        successful,
        failed,
      });

      toast.success(`Import completed: ${successful} successful, ${failed} failed`);
    } catch (error) {
      console.error("Failed to import:", error);
      toast.error("Failed to import curriculum");
    } finally {
      setIsImporting(false);
    }
  };

  const handleDownloadTemplate = () => {
    // Create a simple CSV template
    const headers = "Department,Course,Chapter,Topic,SubTopic\n";
    const exampleRow = "Computer Science,Database Systems,Introduction to Databases,Database Concepts,Data vs Information\n";
    const csvContent = headers + exampleRow;

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "curriculum_import_template.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast.success("Template downloaded");
  };

  const handleReset = () => {
    setFile(null);
    setRecords([]);
    setIsPreview(false);
    setImportSummary(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const validRecords = records.filter(r => r.status === "valid");
  const invalidRecords = records.filter(r => r.status === "invalid");

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-4 md:p-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold text-slate-900 tracking-tight">Curriculum Import</h1>
          <p className="text-slate-600 font-normal text-base mt-1">Bulk upload curriculum from Excel or CSV files</p>
        </div>
        <Button onClick={handleDownloadTemplate} variant="outline" className="border-slate-200 text-slate-600 bg-white h-9 px-4 rounded-lg font-semibold hover:bg-slate-50">
          <Download className="h-4 w-4 mr-2" />
          Download Template
        </Button>
      </div>

      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl font-semibold">
            <FileUp className="h-5 w-5 text-[#594fb6]" />
            Upload File
          </CardTitle>
          <CardDescription className="text-base">
            Upload an Excel or CSV file with curriculum data
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div
            className={cn(
              "border-2 border-dashed rounded-xl p-12 text-center transition-colors",
              file ? "border-slate-300 bg-slate-50" : "border-slate-300 hover:border-slate-400 hover:bg-slate-50"
            )}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileSelect}
              className="hidden"
              id="file-upload"
            />
            <label htmlFor="file-upload" className="cursor-pointer">
              <div className="flex flex-col items-center gap-4">
                <div className={cn(
                  "p-4 rounded-full",
                  file ? "bg-blue-100" : "bg-slate-100"
                )}>
                  {file ? (
                    <FileSpreadsheet className="h-8 w-8 text-blue-600" />
                  ) : (
                    <Upload className="h-8 w-8 text-slate-400" />
                  )}
                </div>
                <div>
                  <p className="text-lg font-medium text-slate-900">
                    {file ? file.name : "Drop your file here or click to browse"}
                  </p>
                  <p className="text-sm text-slate-500 mt-1">
                    Supports Excel (.xlsx, .xls) and CSV files
                  </p>
                </div>
              </div>
            </label>
          </div>

          {file && (
            <div className="mt-6 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <FileText className="h-5 w-5 text-slate-400" />
                <div>
                  <p className="text-sm font-medium text-slate-900">{file.name}</p>
                  <p className="text-xs text-slate-500">{(file.size / 1024).toFixed(2)} KB</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={handleReset}>
                  Reset
                </Button>
                <Button onClick={handlePreview} disabled={isImporting}>
                  {isImporting ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Parsing...
                    </>
                  ) : (
                    "Preview"
                  )}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {isPreview && (
        <Card className="border-slate-200 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl font-semibold">
              <FileText className="h-5 w-5 text-[#594fb6]" />
              Preview Records
            </CardTitle>
            <CardDescription className="text-base">
              Review and validate records before importing
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mb-4 flex items-center gap-4 text-sm">
              <div className="flex items-center gap-2">
                <span className="text-slate-600">Total:</span>
                <span className="font-semibold text-slate-900">{records.length}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-slate-600">Valid:</span>
                <span className="font-semibold text-emerald-600">{validRecords.length}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-slate-600">Invalid:</span>
                <span className="font-semibold text-red-600">{invalidRecords.length}</span>
              </div>
            </div>

            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">Row</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">Department</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">Course</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">Chapter</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">Topic</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">SubTopic</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {records.map((record, index) => (
                    <tr key={index} className={cn(
                      "hover:bg-slate-50",
                      record.status === "invalid" && "bg-red-50"
                    )}>
                      <td className="px-4 py-3 text-sm text-slate-600">{record.row}</td>
                      <td className="px-4 py-3 text-sm text-slate-900">{record.department || "-"}</td>
                      <td className="px-4 py-3 text-sm text-slate-900">{record.course || "-"}</td>
                      <td className="px-4 py-3 text-sm text-slate-900">{record.chapter || "-"}</td>
                      <td className="px-4 py-3 text-sm text-slate-900">{record.topic || "-"}</td>
                      <td className="px-4 py-3 text-sm text-slate-900">{record.subTopic || "-"}</td>
                      <td className="px-4 py-3">
                        {record.status === "valid" ? (
                          <div className="flex items-center gap-2">
                            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                            <span className="text-sm text-emerald-600">Valid</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <XCircle className="h-4 w-4 text-red-500" />
                            <span className="text-sm text-red-600">{record.error}</span>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <Button variant="outline" onClick={handleReset}>
                Cancel
              </Button>
              <Button onClick={handleImport} disabled={isImporting || validRecords.length === 0}>
                {isImporting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Importing...
                  </>
                ) : (
                  "Import Curriculum"
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {importSummary && (
        <Card className="border-slate-200 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl font-semibold">
              <CheckCircle2 className="h-5 w-5 text-emerald-500" />
              Import Summary
            </CardTitle>
            <CardDescription className="text-base">
              Import process completed
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-slate-50 rounded-lg p-4 text-center">
                <p className="text-3xl font-bold text-slate-900">{importSummary.total}</p>
                <p className="text-sm text-slate-600 mt-1">Total Records</p>
              </div>
              <div className="bg-emerald-50 rounded-lg p-4 text-center">
                <p className="text-3xl font-bold text-emerald-600">{importSummary.successful}</p>
                <p className="text-sm text-emerald-600 mt-1">Successful</p>
              </div>
              <div className="bg-red-50 rounded-lg p-4 text-center">
                <p className="text-3xl font-bold text-red-600">{importSummary.failed}</p>
                <p className="text-sm text-red-600 mt-1">Failed</p>
              </div>
            </div>
            <div className="mt-6 flex items-center justify-end">
              <Button onClick={handleReset}>
                Import Another File
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
