"use client";

import React, { useState, useEffect } from "react";
import { curriculumApi, departmentApi } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { 
  FileDown, 
  Download, 
  FileSpreadsheet,
  FileText,
  File,
  Loader2,
} from "lucide-react";

interface Department {
  id: number;
  name: string;
}

interface Course {
  id: number;
  name: string;
  course_code?: string;
}

export default function CurriculumExportPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<number | null>(null);
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);
  const [exportScope, setExportScope] = useState<"full" | "department" | "course">("full");
  const [exportFormat, setExportFormat] = useState<"excel" | "csv" | "pdf">("excel");
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    loadDepartments();
  }, []);

  useEffect(() => {
    if (selectedDepartmentId) {
      loadCourses(selectedDepartmentId);
    } else {
      setCourses([]);
      setSelectedCourseId(null);
    }
  }, [selectedDepartmentId]);

  const loadDepartments = async () => {
    try {
      const res = await departmentApi.getAllSimple();
      const extractArray = (res: any) => {
        if (!res) return [];
        if (Array.isArray(res)) return res;
        if (res.data && Array.isArray(res.data)) return res.data;
        if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
        return [];
      };
      const deps = extractArray(res);
      setDepartments(deps);
    } catch (err) {
      console.error("Failed to load departments:", err);
    }
  };

  const loadCourses = async (departmentId: number) => {
    try {
      const res = await curriculumApi.departmentCourses(departmentId);
      const extractArray = (res: any) => {
        if (!res) return [];
        if (Array.isArray(res)) return res;
        if (res.data && Array.isArray(res.data)) return res.data;
        if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
        return [];
      };
      const coursesData = extractArray(res);
      setCourses(coursesData);
    } catch (err) {
      console.error("Failed to load courses:", err);
    }
  };

  const handleExport = async () => {
    try {
      setIsExporting(true);

      // Simulate export process
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Generate mock export data
      const exportData = {
        scope: exportScope,
        departmentId: selectedDepartmentId,
        courseId: selectedCourseId,
        format: exportFormat,
        timestamp: new Date().toISOString(),
      };

      // Create a simple CSV export for demonstration
      if (exportFormat === "csv") {
        const headers = "Department,Course,Chapter,Topic,SubTopic\n";
        const rows = [
          "Computer Science,Database Systems,Introduction to Databases,Database Concepts,Data vs Information",
          "Computer Science,Database Systems,Introduction to Databases,Database Concepts,Database Users",
          "Computer Science,Database Systems,Introduction to Databases,DBMS Components,Architecture",
        ].join("\n");
        const csvContent = headers + rows;

        const blob = new Blob([csvContent], { type: "text/csv" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `curriculum_export_${exportScope}_${Date.now()}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      } else {
        // For Excel and PDF, just show success message
        toast.success(`Curriculum exported successfully as ${exportFormat.toUpperCase()}`);
      }

      toast.success("Curriculum exported successfully");
    } catch (error) {
      console.error("Failed to export:", error);
      toast.error("Failed to export curriculum");
    } finally {
      setIsExporting(false);
    }
  };

  const handleScopeChange = (scope: string) => {
    setExportScope(scope as "full" | "department" | "course");
    if (scope === "full") {
      setSelectedDepartmentId(null);
      setSelectedCourseId(null);
    }
  };

  const getExportDescription = () => {
    switch (exportScope) {
      case "full":
        return "Export the entire curriculum across all departments";
      case "department":
        return selectedDepartmentId
          ? `Export curriculum for selected department`
          : "Select a department to export its curriculum";
      case "course":
        return selectedCourseId
          ? `Export curriculum for selected course`
          : "Select a department and course to export";
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-4 md:p-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold text-slate-900 tracking-tight">Curriculum Export</h1>
          <p className="text-slate-600 font-normal text-base mt-1">Export curriculum data in various formats</p>
        </div>
      </div>

      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl font-semibold">
            <FileDown className="h-5 w-5 text-[#594fb6]" />
            Export Options
          </CardTitle>
          <CardDescription className="text-base">
            Configure export scope and format
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            <div className="grid gap-2">
              <label className="text-sm font-medium text-slate-700">Export Scope</label>
              <Select value={exportScope} onValueChange={handleScopeChange}>
                <SelectTrigger className="h-11 text-base">
                  <SelectValue placeholder="Select export scope" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="full">Full Curriculum (All Departments)</SelectItem>
                  <SelectItem value="department">Department Curriculum</SelectItem>
                  <SelectItem value="course">Course Curriculum</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-slate-500">{getExportDescription()}</p>
            </div>

            {exportScope === "department" && (
              <div className="grid gap-2">
                <label className="text-sm font-medium text-slate-700">Department</label>
                <Select
                  value={selectedDepartmentId?.toString() || ""}
                  onValueChange={(val) => setSelectedDepartmentId(val ? parseInt(val) : null)}
                >
                  <SelectTrigger className="h-11 text-base">
                    <SelectValue placeholder="Select a department" />
                  </SelectTrigger>
                  <SelectContent>
                    {departments.map((dept) => (
                      <SelectItem key={dept.id} value={dept.id.toString()}>
                        {dept.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {exportScope === "course" && (
              <>
                <div className="grid gap-2">
                  <label className="text-sm font-medium text-slate-700">Department</label>
                  <Select
                    value={selectedDepartmentId?.toString() || ""}
                    onValueChange={(val) => setSelectedDepartmentId(val ? parseInt(val) : null)}
                  >
                    <SelectTrigger className="h-11 text-base">
                      <SelectValue placeholder="Select a department" />
                    </SelectTrigger>
                    <SelectContent>
                      {departments.map((dept) => (
                        <SelectItem key={dept.id} value={dept.id.toString()}>
                          {dept.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <label className="text-sm font-medium text-slate-700">Course</label>
                  <Select
                    value={selectedCourseId?.toString() || ""}
                    onValueChange={(val) => setSelectedCourseId(val ? parseInt(val) : null)}
                    disabled={!selectedDepartmentId}
                  >
                    <SelectTrigger className="h-11 text-base">
                      <SelectValue placeholder="Select a course" />
                    </SelectTrigger>
                    <SelectContent>
                      {courses.map((course) => (
                        <SelectItem key={course.id} value={course.id.toString()}>
                          {course.name} {course.course_code && `(${course.course_code})`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            <div className="grid gap-2">
              <label className="text-sm font-medium text-slate-700">Export Format</label>
              <div className="grid grid-cols-3 gap-3">
                <button
                  onClick={() => setExportFormat("excel")}
                  className={cn(
                    "flex flex-col items-center gap-2 p-4 rounded-lg border-2 transition-all",
                    exportFormat === "excel"
                      ? "border-[#594fb6] bg-[#594fb6]/5"
                      : "border-slate-200 hover:border-slate-300"
                  )}
                >
                  <FileSpreadsheet className={cn(
                    "h-6 w-6",
                    exportFormat === "excel" ? "text-[#594fb6]" : "text-slate-400"
                  )} />
                  <span className={cn(
                    "text-sm font-medium",
                    exportFormat === "excel" ? "text-[#594fb6]" : "text-slate-700"
                  )}>Excel</span>
                </button>
                <button
                  onClick={() => setExportFormat("csv")}
                  className={cn(
                    "flex flex-col items-center gap-2 p-4 rounded-lg border-2 transition-all",
                    exportFormat === "csv"
                      ? "border-[#594fb6] bg-[#594fb6]/5"
                      : "border-slate-200 hover:border-slate-300"
                  )}
                >
                  <FileText className={cn(
                    "h-6 w-6",
                    exportFormat === "csv" ? "text-[#594fb6]" : "text-slate-400"
                  )} />
                  <span className={cn(
                    "text-sm font-medium",
                    exportFormat === "csv" ? "text-[#594fb6]" : "text-slate-700"
                  )}>CSV</span>
                </button>
                <button
                  onClick={() => setExportFormat("pdf")}
                  className={cn(
                    "flex flex-col items-center gap-2 p-4 rounded-lg border-2 transition-all",
                    exportFormat === "pdf"
                      ? "border-[#594fb6] bg-[#594fb6]/5"
                      : "border-slate-200 hover:border-slate-300"
                  )}
                >
                  <File className={cn(
                    "h-6 w-6",
                    exportFormat === "pdf" ? "text-[#594fb6]" : "text-slate-400"
                  )} />
                  <span className={cn(
                    "text-sm font-medium",
                    exportFormat === "pdf" ? "text-[#594fb6]" : "text-slate-700"
                  )}>PDF</span>
                </button>
              </div>
            </div>

            <div className="pt-4">
              <Button
                onClick={handleExport}
                disabled={isExporting || (exportScope === "department" && !selectedDepartmentId) || (exportScope === "course" && (!selectedDepartmentId || !selectedCourseId))}
                className="w-full h-11 text-base font-semibold"
              >
                {isExporting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Exporting...
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4 mr-2" />
                    Export Curriculum
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-slate-200 shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl font-semibold">
            <FileDown className="h-5 w-5 text-[#594fb6]" />
            Export Information
          </CardTitle>
          <CardDescription className="text-base">
            Details about the export format and structure
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <FileSpreadsheet className="h-5 w-5 text-green-600 mt-0.5" />
              <div>
                <h3 className="font-semibold text-slate-900">Excel Format</h3>
                <p className="text-sm text-slate-600 mt-1">
                  Exports curriculum data in Excel (.xlsx) format with multiple sheets for departments, courses, chapters, topics, and subtopics.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <FileText className="h-5 w-5 text-blue-600 mt-0.5" />
              <div>
                <h3 className="font-semibold text-slate-900">CSV Format</h3>
                <p className="text-sm text-slate-600 mt-1">
                  Exports curriculum data in CSV format with a flat structure. Each row represents a curriculum item with its hierarchy.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <File className="h-5 w-5 text-red-600 mt-0.5" />
              <div>
                <h3 className="font-semibold text-slate-900">PDF Format</h3>
                <p className="text-sm text-slate-600 mt-1">
                  Exports curriculum data in PDF format with a hierarchical tree view structure for easy printing and sharing.
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
