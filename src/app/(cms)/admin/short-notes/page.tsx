"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Bookmark, Plus, Trash2, GraduationCap, Layers } from "lucide-react";
import { shortNoteApi, departmentApi } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";

interface ShortNoteItem {
  id: number;
  title: string;
  description?: string;
  department_id?: number;
  course_id?: number;
  chapter_id?: number;
  topic_id?: number;
  sub_topic_id?: number;
  level: 'course' | 'chapter' | 'topic' | 'sub_topic';
  status: 'published' | 'draft' | 'archived';
  audience?: string;
  created_at: string;
  updated_at: string;
  department?: { id: number; name: string };
  course?: { id: number; name: string };
  chapter?: { id: number; name: string };
  topic?: { id: number; topic_name?: string; name?: string };
  subTopic?: { id: number; name: string };
}

interface Department {
  id: number;
  name: string;
}

const extractArray = (res: any) => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (res.data && Array.isArray(res.data)) return res.data;
  if (res.data?.data && Array.isArray(res.data.data)) return res.data.data;
  return [];
};

const LEVEL_OPTIONS = [
  { value: "course", label: "Course" },
  { value: "chapter", label: "Chapter" },
  { value: "topic", label: "Topic" },
  { value: "sub_topic", label: "Sub Topic" },
];

const STATUS_OPTIONS = [
  { value: "published", label: "Published" },
  { value: "draft", label: "Draft" },
  { value: "archived", label: "Archived" },
];

export default function AdminShortNotesPage() {
  const router = useRouter();

  const [items, setItems] = useState<ShortNoteItem[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedDeptId, setSelectedDeptId] = useState<string>("all");
  const [selectedLevel, setSelectedLevel] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ShortNoteItem | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });

  const PAGE_SIZE = 10;

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [notesRes, depsRes] = await Promise.all([
        shortNoteApi.getAll(),
        departmentApi.getAllSimple(),
      ]);
      setItems(extractArray(notesRes));
      setDepartments(extractArray(depsRes));
    } catch (err: any) {
      console.error("Failed to fetch data:", err);
      setError(err?.message || "Failed to load short notes. Please try again.");
      toast.error(err?.message || "Failed to load data.");
    } finally {
      setLoading(false);
    }
  };

  const filteredItems = items.filter((item) => {
    if (selectedDeptId !== "all" && item.department_id?.toString() !== selectedDeptId) return false;
    if (selectedLevel !== "all" && item.level !== selectedLevel) return false;
    if (selectedStatus !== "all" && item.status !== selectedStatus) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      if (!item.title.toLowerCase().includes(q) && !(item.description || "").toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const paginatedItems = filteredItems.slice(
    (pagination.page - 1) * pagination.limit,
    pagination.page * pagination.limit
  );

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    setPagination((prev) => ({ ...prev, page: 1, total: filteredItems.length, totalPages: Math.ceil(filteredItems.length / PAGE_SIZE) }));
  };

  useEffect(() => {
    setPagination((prev) => ({ ...prev, page: 1, total: filteredItems.length, totalPages: Math.ceil(filteredItems.length / PAGE_SIZE) }));
  }, [selectedDeptId, selectedLevel, selectedStatus, items]);

  const handlePageChange = (newPage: number) => {
    setPagination((prev) => ({ ...prev, page: newPage }));
  };

  const handleDelete = async () => {
    if (!selectedItem) return;
    try {
      setIsSubmitting(true);
      await shortNoteApi.delete(selectedItem.id);
      toast.success("Short note deleted successfully");
      setIsDeleteOpen(false);
      setSelectedItem(null);
      fetchInitialData();
    } catch (error: any) {
      if (error.status === 403) toast.error("Delete failed: You don't have permission.");
      else if (error.status === 409) toast.error("Delete failed: Resource in use.");
      else toast.error(error.message || "Failed to delete short note");
    } finally {
      setIsSubmitting(false);
    }
  };

  const columns: Column<ShortNoteItem>[] = [
    {
      key: "title",
      header: "Title",
      render: (item) => (
        <div className="flex flex-col">
          <span className="font-semibold text-slate-900">{safeRender(item.title)}</span>
          {item.description && (
            <span className="text-xs text-slate-500 line-clamp-1 max-w-xs">{safeRender(item.description)}</span>
          )}
        </div>
      ),
    },
    {
      key: "department",
      header: "Department",
      render: (item) => (
        <div className="flex items-center gap-1.5">
          <GraduationCap className="h-3.5 w-3.5 text-slate-400" />
          <span className="text-sm text-slate-700">{item.department?.name || departments.find(d => d.id === item.department_id)?.name || "-"}</span>
        </div>
      ),
    },
    {
      key: "course",
      header: "Course",
      render: (item) => (
        <div className="flex items-center gap-1.5">
          <Bookmark className="h-3.5 w-3.5 text-slate-400" />
          <span className="text-sm text-slate-700">{item.course?.name || "-"}</span>
        </div>
      ),
    },
    {
      key: "chapter",
      header: "Chapter",
      render: (item) => (
        <span className="text-sm text-slate-700">{item.chapter?.name || "-"}</span>
      ),
    },
    {
      key: "topic",
      header: "Topic",
      render: (item) => (
        <span className="text-sm text-slate-700">{item.topic?.topic_name || item.topic?.name || "-"}</span>
      ),
    },
    {
      key: "sub_topic",
      header: "Subtopic",
      render: (item) => (
        <span className="text-sm text-slate-700">{item.subTopic?.name || "-"}</span>
      ),
    },
    {
      key: "level",
      header: "Level",
      render: (item) => (
        <Badge variant="outline" className={
          item.level === "course" ? "bg-blue-50 text-blue-700 border-blue-200" :
          item.level === "chapter" ? "bg-purple-50 text-purple-700 border-purple-200" :
          item.level === "topic" ? "bg-amber-50 text-amber-700 border-amber-200" :
          "bg-emerald-50 text-emerald-700 border-emerald-200"
        }>
          <Layers className="h-3 w-3 mr-1" />
          {LEVEL_OPTIONS.find(o => o.value === item.level)?.label || item.level}
        </Badge>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (item) => (
        item.status === "published"
          ? <Badge variant="default" className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">Published</Badge>
          : item.status === "draft"
          ? <Badge variant="secondary">Draft</Badge>
          : <Badge variant="outline" className="text-slate-500">Archived</Badge>
      ),
    },
    {
      key: "created_at",
      header: "Created",
      render: (item) => (
        <span className="text-xs text-slate-500">
          {item.created_at ? new Date(item.created_at).toLocaleDateString(undefined, {
            year: 'numeric', month: 'short', day: 'numeric'
          }) : "-"}
        </span>
      ),
    },
  ];

  const filterNode = (
    <div className="flex items-center gap-2 flex-wrap">
      <Select value={selectedDeptId} onValueChange={setSelectedDeptId}>
        <SelectTrigger className="w-44">
          <SelectValue placeholder="All Departments" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Departments</SelectItem>
          {departments.map((dept) => (
            <SelectItem key={dept.id} value={dept.id.toString()}>{dept.name}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={selectedLevel} onValueChange={setSelectedLevel}>
        <SelectTrigger className="w-36">
          <SelectValue placeholder="All Levels" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Levels</SelectItem>
          {LEVEL_OPTIONS.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={selectedStatus} onValueChange={setSelectedStatus}>
        <SelectTrigger className="w-36">
          <SelectValue placeholder="All Status" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Status</SelectItem>
          {STATUS_OPTIONS.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Bookmark className="h-6 w-6 text-amber-500" />
            Short Notes
          </h1>
          <p className="text-slate-500">Manage curriculum-linked short notes with multi-language assets.</p>
        </div>
        <Button
          onClick={() => router.push("/admin/short-notes/create")}
          className="bg-amber-500 hover:bg-amber-600 text-white font-semibold shadow-md shadow-amber-500/10"
        >
          <Plus className="w-4 h-4 mr-2" />
          Create Short Note
        </Button>
      </div>

      <AdminDataTable<ShortNoteItem>
        title="All Short Notes"
        data={paginatedItems}
        columns={columns}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={handlePageChange}
        onRetry={fetchInitialData}
        onSearch={handleSearch}
        searchPlaceholder="Search title or description..."
        onEdit={(item) => router.push(`/admin/short-notes/${item.id}/edit`)}
        onDelete={(item) => {
          setSelectedItem(item);
          setIsDeleteOpen(true);
        }}
        filters={filterNode}
        emptyMessage="No short notes found. Create one to get started."
      />

      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-destructive flex items-center gap-2">
              <Trash2 className="h-5 w-5" />
              Delete Short Note
            </DialogTitle>
            <DialogDescription className="pt-2">
              Are you sure you want to delete <strong>{safeRender(selectedItem?.title)}</strong>?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isSubmitting}>
              {isSubmitting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
