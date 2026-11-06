"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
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
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Layers, Bookmark, Plus, Trash2, GraduationCap, BookOpen, Filter } from "lucide-react";
import { shortNoteApi, departmentApi, courseApi } from "@/lib/api";
import { safeRender } from "@/lib/utils/safe-render";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";

interface ShortNoteItem {
  id: number;
  title: string;
  description?: string;
  department_id?: number;
  course_id?: number;
  chapter_id?: number;
  topic_id?: number;
  sub_topic_id?: number;
  level: "course" | "chapter" | "topic" | "sub_topic";
  status: "published" | "draft" | "archived";
  created_at: string;
  updated_at: string;
  department?: { id: number; name: string };
  course?: { id: number; name: string };
  chapter?: { id: number; name: string };
}

const LEVEL_OPTIONS = [
  { value: "course", label: "Course" },
  { value: "chapter", label: "Chapter" },
  { value: "topic", label: "Topic" },
  { value: "sub_topic", label: "Sub Topic" },
];

export default function AdminShortNotesPage() {
  const router = useRouter();

  const [notes, setNotes] = useState<ShortNoteItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
  const [search, setSearch] = useState("");
  
  // Filters
  const [filterDept, setFilterDept] = useState<string>("all");
  const [filterCourse, setFilterCourse] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");

  const [departments, setDepartments] = useState<{id: number, name: string}[]>([]);
  const [courses, setCourses] = useState<{id: number, name: string}[]>([]);

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ShortNoteItem | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchNotes = useCallback(async (page = 1, searchQuery = search) => {
    setLoading(true);
    try {
      const params: any = {
        page,
        per_page: 10,
        search: searchQuery || undefined,
      };
      if (filterDept !== "all") params.department_id = parseInt(filterDept);
      if (filterCourse !== "all") params.course_id = parseInt(filterCourse);
      // Status filter might need backend support if not present
      
      const res = await shortNoteApi.getPaginated(params);
      setNotes(res.data || res);
      // Simplified pagination parsing based on expected Laravel response
      setPagination({
        page: res.current_page || page,
        limit: res.per_page || 10,
        total: res.total || 0,
        totalPages: res.last_page || 0,
      });
    } catch (err: any) {
      toast.error(err?.message || "Failed to load short notes");
    } finally {
      setLoading(false);
    }
  }, [search, filterDept, filterCourse]);

  useEffect(() => {
    fetchNotes(1);
  }, [fetchNotes, filterStatus]);

  useEffect(() => {
    departmentApi.getAllSimple().then(setDepartments);
    courseApi.getAll().then(res => setCourses(res.data || res));
  }, []);

  const noteColumns: Column<ShortNoteItem>[] = [
    {
        key: "select",
        header: <Checkbox checked={notes.length > 0 && selectedIds.length === notes.length} onCheckedChange={(checked) => setSelectedIds(checked ? notes.map(n => n.id) : [])} />,
        render: (item) => <Checkbox checked={selectedIds.includes(item.id)} onCheckedChange={(checked) => setSelectedIds(prev => checked ? [...prev, item.id] : prev.filter(id => id !== item.id))} />
    },
    {
      key: "title",
      header: "Note Title",
      render: (item) => (
        <button className="text-left hover:text-amber-600" onClick={() => router.push(`/admin/short-notes/${item.id}`)}>
          <span className="font-semibold">{safeRender(item.title)}</span>
        </button>
      ),
    },
    {
        key: "department",
        header: "Department",
        render: (item) => <span className="text-sm">{item.department?.name || "-"}</span>
    },
    {
        key: "course",
        header: "Course",
        render: (item) => <span className="text-sm">{item.course?.name || "-"}</span>
    },
    {
        key: "status",
        header: "Status",
        render: (item) => (
          <Badge variant={item.status === 'published' ? 'default' : 'secondary'}>
            {item.status}
          </Badge>
        ),
    },
    {
        key: "updated_at",
        header: "Last Updated",
        render: (item) => new Date(item.updated_at).toLocaleDateString()
    }
  ];

  const handleDelete = async () => {
    if (!selectedItem) return;
    try {
      setIsSubmitting(true);
      await shortNoteApi.delete(selectedItem.id);
      toast.success("Note deleted");
      setIsDeleteOpen(false);
      fetchNotes(pagination.page);
    } catch {
      toast.error("Failed to delete");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Short Notes</h1>
          <p className="text-slate-500">Create and manage educational notes.</p>
        </div>
        <Button onClick={() => router.push("/admin/short-notes/create")}>
            <Plus className="mr-2 h-4 w-4" /> Create Note
        </Button>
      </div>

      <AdminDataTable<ShortNoteItem>
        title="All Notes"
        data={notes}
        columns={noteColumns}
        loading={loading}
        pagination={pagination}
        onPageChange={(p) => fetchNotes(p)}
        onSearch={(q) => { setSearch(q); fetchNotes(1, q); }}
        onEdit={(item) => router.push(`/admin/short-notes/${item.id}/edit`)}
        onDelete={(item) => { setSelectedItem(item); setIsDeleteOpen(true); }}
        filters={
            <>
                <Select value={filterDept} onValueChange={setFilterDept}>
                    <SelectTrigger className="w-[180px]">
                        <SelectValue placeholder="Department" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">All Departments</SelectItem>
                        {departments.map(d => <SelectItem key={d.id} value={d.id.toString()}>{d.name}</SelectItem>)}
                    </SelectContent>
                </Select>
                <Select value={filterStatus} onValueChange={setFilterStatus}>
                    <SelectTrigger className="w-[150px]">
                        <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">All Status</SelectItem>
                        <SelectItem value="published">Published</SelectItem>
                        <SelectItem value="draft">Draft</SelectItem>
                    </SelectContent>
                </Select>
            </>
        }
      />

      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Delete Note</DialogTitle>
                <DialogDescription>Are you sure?</DialogDescription>
            </DialogHeader>
            <DialogFooter>
                <Button variant="destructive" onClick={handleDelete} disabled={isSubmitting}>Delete</Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
