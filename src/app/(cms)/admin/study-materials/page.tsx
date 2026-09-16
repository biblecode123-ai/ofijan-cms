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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { FileText, Bookmark, Book, Download, Trash2, Edit, FileDown, Plus } from "lucide-react";
import { studyMaterialApi, type StudyMaterial } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
import { useRouter, useSearchParams } from "next/navigation";

export default function AdminStudyMaterialsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const typeFilter = searchParams.get("type");
  
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedMaterial, setSelectedMaterial] = useState<StudyMaterial | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    fetchInitialData();
  }, [typeFilter]);

  const fetchInitialData = async () => {
    try {
      setLoading(true);
      setError(null);

      const params: any = {};
      if (typeFilter) {
        params.type = typeFilter;
      }

      const matsRes = await studyMaterialApi.getAll(params);
      
      const extractArray = (res: any) => {
        if (!res) return [];
        if (Array.isArray(res)) return res;
        if (res.data && Array.isArray(res.data)) return res.data;
        return [];
      };

      setMaterials(extractArray(matsRes));
    } catch (err: any) {
      console.error("Failed to fetch data:", err);
      setError(err?.message || "Failed to load study materials. Please try again.");
      toast.error(err?.message || "Failed to load data.");
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (query: string) => {
    if (!query) {
      fetchInitialData();
      return;
    }
    const filtered = materials.filter(m => 
      m.title.toLowerCase().includes(query.toLowerCase()) ||
      m.description?.toLowerCase().includes(query.toLowerCase())
    );
    setMaterials(filtered);
  };

  const handleDelete = async () => {
    if (!selectedMaterial) return;
    try {
      setIsSubmitting(true);
      await studyMaterialApi.delete(selectedMaterial.id);
      toast.success("Study material deleted successfully");
      setIsDeleteOpen(false);
      fetchInitialData();
    } catch (error: any) {
      toast.error(error.message || "Failed to delete study material");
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
      a.download = material.original_filename || `material-${material.id}.${material.file_extension}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success("Download started");
    } catch (err) {
      toast.error("Failed to download file");
    }
  };

  const getTypeBadge = (type: string) => {
    switch (type) {
      case 'blueprint':
        return <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100 border-none"><FileText className="w-3 h-3 mr-1" /> Blueprint</Badge>;
      case 'short_note':
        return <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100 border-none"><Bookmark className="w-3 h-3 mr-1" /> Short Note</Badge>;
      case 'book':
        return <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 border-none"><Book className="w-3 h-3 mr-1" /> Book</Badge>;
      default:
        return <Badge variant="outline" className="text-slate-500">{type}</Badge>;
    }
  };

  const columns: Column<StudyMaterial>[] = [
    {
      key: "title",
      header: "Title",
      render: (item) => (
        <div className="flex flex-col">
          <span className="font-semibold text-slate-900">{safeRender(item.title)}</span>
          <span className="text-xs text-slate-500 line-clamp-1">{safeRender(item.description)}</span>
        </div>
      )
    },
    {
      key: "type",
      header: "Type",
      render: (item) => getTypeBadge(item.type)
    },
    {
      key: "audience",
      header: "Audience",
      render: (item) => {
        const aud = item.audience || (item.is_premium ? 'premium' : 'public');
        if (aud === 'tutorial') return <Badge variant="outline" className="bg-purple-100 text-purple-700 border-purple-200">Tutorial</Badge>;
        if (aud === 'premium') return <Badge variant="outline" className="bg-amber-100 text-amber-700 border-amber-200">Premium</Badge>;
        return <Badge variant="outline" className="bg-emerald-100 text-emerald-700 border-emerald-200">Public</Badge>;
      }
    },
    {
      key: "topic",
      header: "Course / Topic",
      render: (item) => (
        <div className="text-sm text-slate-600">
          {item.course ? <span className="block text-xs text-slate-400">{item.course.name}</span> : null}
          <span>{item.topic?.topic_name || item.topic?.name || "-"}</span>
        </div>
      )
    },
    {
      key: "download_count",
      header: "Downloads",
      render: (item) => (
        <div className="flex items-center gap-1 text-slate-600">
          <Download className="w-3 h-3" />
          <span className="text-sm">{item.download_count || 0}</span>
        </div>
      )
    },
    {
      key: "created_at",
      header: "Date",
      render: (item) => (
        <span className="text-xs text-slate-500">
          {item.created_at ? new Date(item.created_at).toLocaleDateString() : "-"}
        </span>
      )
    }
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Study Materials</h1>
          <p className="text-slate-500">Manage blueprints, short notes, and PDF resources.</p>
        </div>
        <Button onClick={() => router.push("/admin/study-materials/upload")}>
          <Plus className="w-4 h-4 mr-2" />
          Upload Material
        </Button>
      </div>

      <AdminDataTable<StudyMaterial>
        title="Study Materials"
        data={materials}
        columns={columns}
        loading={loading}
        error={error}
        onRetry={fetchInitialData}
        onSearch={handleSearch}
        onEdit={(item: StudyMaterial) => router.push(`/admin/study-materials/${item.id}/edit`)}
        onDelete={(item: StudyMaterial) => {
          setSelectedMaterial(item);
          setIsDeleteOpen(true);
        }}
        actions={[
          {
            label: "Download",
            icon: FileDown,
            onClick: (item: StudyMaterial) => handleDownload(item),
          }
        ]}
        emptyMessage="No study materials found. Start by uploading one."
      />

      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-destructive">Delete Study Material</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{selectedMaterial?.title}</strong>? 
              This action cannot be undone and the file will be removed.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isSubmitting}>
              {isSubmitting ? "Deleting..." : "Delete Material"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
