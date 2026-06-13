"use client";

import React, { useState, useEffect } from "react";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Bookmark, Download, FileDown, Plus, BookOpen, Trash2, Edit } from "lucide-react";
import { studyMaterialApi, departmentApi, type StudyMaterial } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
import { useRouter } from "next/navigation";

export default function AdminShortNotesPage() {
  const router = useRouter();
  
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [filteredMaterials, setFilteredMaterials] = useState<StudyMaterial[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedDeptId, setSelectedDeptId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedMaterial, setSelectedMaterial] = useState<StudyMaterial | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Force type: 'short_note' to only fetch short notes
      const [matsRes, depsRes] = await Promise.all([
        studyMaterialApi.getAll({ type: 'short_note' }),
        departmentApi.getAll(),
      ]);
      
      const extractArray = (res: any) => {
        if (!res) return [];
        if (Array.isArray(res)) return res;
        if (res.data && Array.isArray(res.data)) return res.data;
        return [];
      };

      const mats = extractArray(matsRes);
      setMaterials(mats);
      setFilteredMaterials(mats);
      setDepartments(extractArray(depsRes));
    } catch (err: any) {
      console.error("Failed to fetch data:", err);
      setError("Failed to load short notes. Please try again.");
      toast.error("Failed to load data.");
    } finally {
      setLoading(false);
    }
  };

  // Filter materials based on department and search query
  useEffect(() => {
    let result = [...materials];

    if (selectedDeptId !== "all") {
      result = result.filter(
        (m) => m.department_id?.toString() === selectedDeptId
      );
    }

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (m) =>
          m.title.toLowerCase().includes(query) ||
          m.description?.toLowerCase().includes(query)
      );
    }

    setFilteredMaterials(result);
  }, [selectedDeptId, searchQuery, materials]);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
  };

  const handleDelete = async () => {
    if (!selectedMaterial) return;
    try {
      setIsSubmitting(true);
      await studyMaterialApi.delete(selectedMaterial.id);
      toast.success("Short note deleted successfully");
      setIsDeleteOpen(false);
      fetchInitialData();
    } catch (error: any) {
      toast.error(error.message || "Failed to delete short note");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDownload = async (material: StudyMaterial) => {
    try {
      const blob = await studyMaterialApi.download(material.id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = material.original_filename || `short-note-${material.id}.${material.file_extension}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success("Download started");
    } catch (err) {
      toast.error("Failed to download file");
    }
  };

  const columns: Column<StudyMaterial>[] = [
    {
      key: "title",
      header: "Title",
      render: (item) => (
        <div className="flex flex-col">
          <span className="font-semibold text-slate-900">{safeRender(item.title)}</span>
          <span className="text-xs text-slate-500 line-clamp-1 max-w-md">{safeRender(item.description)}</span>
        </div>
      )
    },
    {
      key: "department",
      header: "Department",
      render: (item) => (
        <Badge variant="outline" className="bg-slate-50 text-slate-700 border-slate-200">
          {item.department?.name || departments.find(d => d.id === item.department_id)?.name || "All Departments"}
        </Badge>
      )
    },
    {
      key: "download_count",
      header: "Downloads",
      render: (item) => (
        <div className="flex items-center gap-1.5 text-slate-600">
          <Download className="w-3.5 h-3.5" />
          <span className="text-sm font-medium">{item.download_count || 0}</span>
        </div>
      )
    },
    {
      key: "created_at",
      header: "Uploaded Date",
      render: (item) => (
        <span className="text-xs text-slate-500">
          {item.created_at ? new Date(item.created_at).toLocaleDateString(undefined, {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
          }) : "-"}
        </span>
      )
    }
  ];

  const departmentFilterNode = (
    <div className="flex items-center gap-2">
      <select
        className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-950"
        value={selectedDeptId}
        onChange={(e) => setSelectedDeptId(e.target.value)}
      >
        <option value="all">All Departments</option>
        {departments.map((dept) => (
          <option key={dept.id} value={String(dept.id)}>
            {dept.name}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Bookmark className="h-6 w-6 text-amber-500" />
            Short Notes Workspace
          </h1>
          <p className="text-slate-500">Upload and manage quick-reference short notes for students.</p>
        </div>
        <Button 
          onClick={() => router.push("/admin/short-notes/create")}
          className="bg-amber-500 hover:bg-amber-600 text-white font-semibold transition-all shadow-md shadow-amber-500/10"
        >
          <Plus className="w-4 h-4 mr-2" />
          Create Short Note
        </Button>
      </div>

      <AdminDataTable<StudyMaterial>
        title="Short Notes"
        data={filteredMaterials}
        columns={columns}
        loading={loading}
        error={error}
        onRetry={fetchInitialData}
        onSearch={handleSearch}
        searchPlaceholder="Search title or description..."
        onEdit={(item: StudyMaterial) => router.push(`/admin/short-notes/${item.id}/edit`)}
        onDelete={(item: StudyMaterial) => {
          setSelectedMaterial(item);
          setIsDeleteOpen(true);
        }}
        actions={[
          {
            label: "Download File",
            icon: FileDown,
            onClick: (item: StudyMaterial) => handleDownload(item),
          }
        ]}
        filters={departmentFilterNode}
        emptyMessage="No short notes found. Get started by uploading one!"
      />

      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-destructive flex items-center gap-2">
              <Trash2 className="h-5 w-5" />
              Delete Short Note
            </DialogTitle>
            <DialogDescription className="pt-2">
              Are you sure you want to delete <strong>{selectedMaterial?.title}</strong>? 
              This action cannot be undone and this document will no longer be accessible to students.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isSubmitting}>
              {isSubmitting ? "Deleting..." : "Delete Note"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
