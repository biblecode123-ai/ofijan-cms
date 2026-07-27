"use client";

import React, { useEffect, useState, useRef, useMemo } from "react";
import { milestoneApi, type Milestone, type MilestoneCreatePayload, userApi, type User } from "@/lib/api";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SelectGroup,
  SelectLabel,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, Loader2, Target, Calendar, Users, FileQuestion, FileText, ClipboardCheck, GraduationCap, CheckCircle, XCircle, Clock, Edit3, Search, ChevronsUpDown, X } from "lucide-react";

type TargetType = "questions" | "exams" | "quizzes" | "students";
type MilestoneStatus = "active" | "completed" | "failed";

const targetTypeConfig = {
  questions: { label: "Questions", icon: FileQuestion, color: "bg-[#594fb6]" },
  exams: { label: "Exams", icon: FileText, color: "bg-orange-500" },
  quizzes: { label: "Quizzes", icon: ClipboardCheck, color: "bg-blue-500" },
  students: { label: "Students", icon: GraduationCap, color: "bg-green-500" },
};

const statusConfig = {
  active: { label: "Active", variant: "default" as const, icon: Clock },
  completed: { label: "Completed", variant: "success" as const, icon: CheckCircle },
  failed: { label: "Failed", variant: "destructive" as const, icon: XCircle },
};

export default function AdminMilestonesPage() {
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [encoders, setEncoders] = useState<User[]>([]);
  const [teachers, setTeachers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<MilestoneStatus | "all">("active");
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  // Encoder search state
  const [encoderSearchOpen, setEncoderSearchOpen] = useState(false);
  const [encoderSearchQuery, setEncoderSearchQuery] = useState("");
  const encoderSearchRef = useRef<HTMLDivElement>(null);

  // Filtered encoder/teacher lists for search
  const filteredEncoders = useMemo(() => {
    if (!encoderSearchQuery) return encoders;
    const q = encoderSearchQuery.toLowerCase();
    return encoders.filter(e =>
      e.name?.toLowerCase().includes(q) ||
      e.email?.toLowerCase().includes(q)
    );
  }, [encoders, encoderSearchQuery]);

  const filteredTeachers = useMemo(() => {
    if (!encoderSearchQuery) return teachers;
    const q = encoderSearchQuery.toLowerCase();
    return teachers.filter(t =>
      t.name?.toLowerCase().includes(q) ||
      t.email?.toLowerCase().includes(q)
    );
  }, [teachers, encoderSearchQuery]);

  // Click-outside to close the search dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (encoderSearchRef.current && !encoderSearchRef.current.contains(e.target as Node)) {
        setEncoderSearchOpen(false);
        setEncoderSearchQuery("");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Create milestone dialog state
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [encodersLoading, setEncodersLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [newMilestone, setNewMilestone] = useState<MilestoneCreatePayload & { encoder_name?: string; encoder_email?: string }>({
    encoder_id: "",
    title: "",
    description: "",
    target_type: "questions",
    target_count: 10,
    start_date: new Date().toISOString().split("T")[0],
    end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    period_start: new Date().toISOString().split("T")[0],
    period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    encoder_name: "",
    encoder_email: "",
  });

  // Currently selected encoder object for display
  const selectedEncoder = useMemo(() =>
    [...encoders, ...teachers].find(u => String(u.id) === newMilestone.encoder_id),
    [encoders, teachers, newMilestone.encoder_id]
  );

  // Edit milestone dialog state
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingMilestone, setEditingMilestone] = useState<Milestone | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState<Partial<MilestoneCreatePayload>>({});

  const fetchUsersFromMilestones = (milestonesData: Milestone[]) => {
    const encoderMap = new Map<number, User>();
    milestonesData.forEach((m) => {
      if (m.encoder_id && m.encoder_name) {
        const id = Number(m.encoder_id);
        if (!encoderMap.has(id)) {
          encoderMap.set(id, { id, name: m.encoder_name || "", email: m.encoder_email || "", role: "encoder" } as unknown as User);
        }
      }
    });
    return Array.from(encoderMap.values());
  };

  const fetchEncoders = async (milestonesData?: Milestone[]) => {
    setEncodersLoading(true);
    try {
      const users = await userApi.getEncoders();
      if (users.length > 0) { setEncoders(users); setEncodersLoading(false); return; }
    } catch { /* fall through */ }
    try {
      const all = await userApi.getAllNoPagination();
      const filtered = all.filter((u) => u.role === "encoder");
      if (filtered.length > 0) { setEncoders(filtered); setEncodersLoading(false); return; }
    } catch { /* fall through */ }
    if (milestonesData && milestonesData.length > 0) {
      const extracted = fetchUsersFromMilestones(milestonesData);
      if (extracted.length > 0) { setEncoders(extracted); setEncodersLoading(false); return; }
    }
    setEncodersLoading(false);
  };

  const fetchTeachers = async (milestonesData?: Milestone[]) => {
    try {
      const response = await userApi.getAll();
      let allUsers: User[] = Array.isArray(response) ? response : (response as any)?.data || [];
      const teacherUsers = allUsers.filter((u) => u.role === "teacher");
      if (teacherUsers.length > 0) { setTeachers(teacherUsers); return; }
    } catch { /* fall through */ }
    try {
      const all = await userApi.getAllNoPagination();
      const filtered = all.filter((u) => u.role === "teacher");
      if (filtered.length > 0) { setTeachers(filtered); return; }
    } catch { /* fall through */ }
    if (milestonesData && milestonesData.length > 0) {
      const extracted = fetchUsersFromMilestones(milestonesData);
      if (extracted.length > 0) { setTeachers(extracted); return; }
    }
  };

  const fetchMilestones = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await milestoneApi.getAll();
      let safeData = Array.isArray(data) ? data : (data as any)?.data || [];
      if (!Array.isArray(safeData)) safeData = [];
      setMilestones(safeData);
      return safeData;
    } catch (err: any) {
      console.error("Failed to fetch milestones:", err);
      const errorMessage = err?.message || "Failed to load milestones. Please check your connection.";
      setError(errorMessage);
      setMilestones([]);
      return [];
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    (async () => {
      const data = await fetchMilestones();
      fetchEncoders(data);
      fetchTeachers(data);
    })();
  }, []);

  const getMilestonesByStatus = (status: MilestoneStatus | "all") => {
    let filtered = status === "all" ? milestones : milestones.filter((m) => m.status === status);

    if (searchQuery) {
      filtered = filtered.filter(
        (m) =>
          m.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          m.encoder_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          m.description?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    return filtered;
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);
  };

  const handleDeleteMilestone = async (milestone: Milestone) => {
    if (!confirm(`Are you sure you want to delete "${milestone.title}"?`)) return;

    try {
      await milestoneApi.delete(milestone.id);
      toast.success("Milestone deleted successfully");
      fetchMilestones();
    } catch (err) {
      toast.error("Failed to delete milestone");
    }
  };

  const handleCreateMilestone = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!newMilestone.encoder_id || !newMilestone.title || !newMilestone.target_count) {
      toast.error("Please fill in all required fields");
      return;
    }

    if (newMilestone.target_count <= 0) {
      toast.error("Target count must be greater than 0");
      return;
    }

    if (new Date(newMilestone.end_date) <= new Date(newMilestone.start_date)) {
      toast.error("End date must be after start date");
      return;
    }

    try {
      setIsCreating(true);
      await milestoneApi.create(newMilestone);
      toast.success("Milestone created successfully!");
      setIsCreateDialogOpen(false);
      setNewMilestone({
        encoder_id: "",
        title: "",
        description: "",
        target_type: "questions",
        target_count: 10,
        start_date: new Date().toISOString().split("T")[0],
        end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
        period_start: new Date().toISOString().split("T")[0],
        period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
        encoder_name: "",
        encoder_email: "",
      });
      fetchMilestones();
    } catch (err: any) {
      toast.error(err.message || "Failed to create milestone");
    } finally {
      setIsCreating(false);
    }
  };

  const handleEditMilestone = (milestone: Milestone) => {
    setEditingMilestone(milestone);
    setEditForm({
      encoder_id: milestone.encoder_id,
      title: milestone.title,
      description: milestone.description || "",
      target_type: milestone.target_type,
      target_count: milestone.target_count,
      start_date: milestone.start_date,
      end_date: milestone.end_date,
      period_start: milestone.start_date,
      period_end: milestone.end_date,
    });
    setIsEditDialogOpen(true);
  };

  const handleUpdateMilestone = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!editingMilestone) return;

    if (!editForm.encoder_id || !editForm.title || !editForm.target_count) {
      toast.error("Please fill in all required fields");
      return;
    }

    if (editForm.target_count <= 0) {
      toast.error("Target count must be greater than 0");
      return;
    }

    if (editForm.end_date && editForm.start_date && new Date(editForm.end_date) <= new Date(editForm.start_date)) {
      toast.error("End date must be after start date");
      return;
    }

    try {
      setIsEditing(true);
      await milestoneApi.update(editingMilestone.id, editForm);
      toast.success("Milestone updated successfully!");
      setIsEditDialogOpen(false);
      setEditingMilestone(null);
      setEditForm({});
      fetchMilestones();
    } catch (err: any) {
      toast.error(err.message || "Failed to update milestone");
    } finally {
      setIsEditing(false);
    }
  };

  const getProgressPercentage = (milestone: Milestone) => {
    if (milestone.target_count === 0) return 0;
    return Math.min(100, Math.round((milestone.current_count / milestone.target_count) * 100));
  };

  const columns: Column<Milestone>[] = [
    {
      key: "encoder",
      header: "Encoder",
      render: (milestone) => (
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-full bg-[#594fb6]/10 flex items-center justify-center">
            <Users className="h-4 w-4 text-[#594fb6]" />
          </div>
          <div>
            <div className="font-medium text-slate-900">{milestone.encoder_name || "Unknown"}</div>
            <div className="text-xs text-slate-500">{milestone.encoder_email || ""}</div>
          </div>
        </div>
      ),
    },
    {
      key: "title",
      header: "Milestone",
      render: (milestone) => (
        <div>
          <div className="font-medium text-slate-900">{milestone.title}</div>
          {milestone.description && (
            <div className="text-xs text-slate-500 mt-1 max-w-xs truncate">{milestone.description}</div>
          )}
        </div>
      ),
    },
    {
      key: "target_type",
      header: "Type",
      render: (milestone) => {
        const config = targetTypeConfig[milestone.target_type as TargetType];
        return (
          <div className="flex items-center gap-2">
            <div className={`p-1.5 rounded-lg ${config.color}`}>
              <config.icon className="h-3 w-3 text-white" />
            </div>
            <span className="text-sm text-slate-600">{config.label}</span>
          </div>
        );
      },
    },
    {
      key: "progress",
      header: "Progress",
      render: (milestone) => {
        const percentage = getProgressPercentage(milestone);
        return (
          <div className="w-32">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-slate-500">
                {milestone.current_count} / {milestone.target_count}
              </span>
              <span className="text-xs font-medium text-slate-700">{percentage}%</span>
            </div>
            <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  percentage >= 100
                    ? "bg-green-500"
                    : percentage >= 50
                    ? "bg-[#594fb6]"
                    : "bg-blue-500"
                }`}
                style={{ width: `${percentage}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: "dates",
      header: "Duration",
      render: (milestone) => (
        <div className="text-sm">
          <div className="text-slate-600">
            {new Date(milestone.start_date).toLocaleDateString()} - {new Date(milestone.end_date).toLocaleDateString()}
          </div>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (milestone) => {
        const config = statusConfig[milestone.status as MilestoneStatus];
        return (
          <Badge variant={config.variant} className="flex items-center gap-1 w-fit">
            <config.icon className="h-3 w-3" />
            {config.label}
          </Badge>
        );
      },
    },
    {
      key: "actions",
      header: "Actions",
      render: (milestone) => (
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleEditMilestone(milestone)}
            className="text-[#594fb6] hover:text-[#594fb6] hover:bg-[#594fb6]/10"
          >
            <Edit3 className="h-4 w-4 mr-1" />
            Edit
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleDeleteMilestone(milestone)}
            className="text-red-500 hover:text-red-600 hover:bg-red-50"
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  // Calculate statistics
  const stats = {
    active: milestones.filter((m) => m.status === "active").length,
    completed: milestones.filter((m) => m.status === "completed").length,
    failed: milestones.filter((m) => m.status === "failed").length,
    total: milestones.length,
  };

  const currentMilestones = getMilestonesByStatus(activeTab);
  const total = currentMilestones.length;
  const totalPages = Math.ceil(total / pagination.limit);
  const paginatedData = currentMilestones.slice(
    (pagination.page - 1) * pagination.limit,
    pagination.page * pagination.limit
  );

  return (
    <>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Milestones</h1>
          <p className="text-slate-500">Set and track performance goals for encoders</p>
        </div>
        <Dialog open={isCreateDialogOpen} onOpenChange={(open) => {
          setIsCreateDialogOpen(open);
          if (!open) {
            setEncoderSearchOpen(false);
            setEncoderSearchQuery("");
          }
        }}>
          <DialogTrigger asChild>
            <Button className="bg-[#594fb6] hover:bg-[#594fb6]/90">
              <Plus className="mr-2 h-4 w-4" />
              Create Milestone
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Create New Milestone</DialogTitle>
              <DialogDescription>
                Set a performance target for an encoder. Progress will be tracked automatically based on their content creation.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreateMilestone}>
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <Label>Assign To</Label>
                  {encodersLoading ? (
                    <div className="flex items-center gap-2 h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-400">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading encoders...
                    </div>
                  ) : (
                    <div className="relative" ref={encoderSearchRef}>
                      {/* Trigger Button */}
                      <button
                        type="button"
                        onClick={() => setEncoderSearchOpen(!encoderSearchOpen)}
                        className="flex h-10 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm hover:bg-slate-50 transition-colors focus:outline-none focus:ring-2 focus:ring-[#594fb6]/20 focus:border-[#594fb6]"
                      >
                        {selectedEncoder ? (
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="h-6 w-6 shrink-0 rounded-full bg-[#594fb6]/10 flex items-center justify-center text-[10px] font-bold text-[#594fb6]">
                              {selectedEncoder.name?.charAt(0)?.toUpperCase() || 'U'}
                            </div>
                            <span className="truncate font-medium text-slate-900">{selectedEncoder.name}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400">
                            {encoders.length + teachers.length === 0 ? "No users available" : "Select an encoder..."}
                          </span>
                        )}
                        <ChevronsUpDown className="h-4 w-4 shrink-0 text-slate-400 ml-2" />
                      </button>

                      {/* Search Dropdown */}
                      {encoderSearchOpen && (
                        <div className="absolute z-50 w-full mt-1.5 rounded-xl border border-slate-200 bg-white shadow-lg shadow-slate-200/50 overflow-hidden">
                          {/* Search Input */}
                          <div className="p-2 border-b border-slate-100">
                            <div className="relative">
                              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                              <input
                                autoFocus
                                placeholder="Search by name or email..."
                                value={encoderSearchQuery}
                                onChange={(e) => setEncoderSearchQuery(e.target.value)}
                                className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 bg-slate-50 text-sm outline-none transition-all focus:border-[#594fb6] focus:ring-1 focus:ring-[#594fb6]/20 focus:bg-white"
                              />
                              {encoderSearchQuery && (
                                <button
                                  type="button"
                                  onClick={() => setEncoderSearchQuery("")}
                                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Results */}
                          <div className="max-h-60 overflow-y-auto p-1.5">
                            {filteredEncoders.length > 0 && (
                              <div>
                                <div className="px-2 py-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                                  Encoders
                                </div>
                                {filteredEncoders.map((encoder) => (
                                  <button
                                    key={encoder.id}
                                    type="button"
                                    onClick={() => {
                                      setNewMilestone({
                                        ...newMilestone,
                                        encoder_id: String(encoder.id),
                                        encoder_name: encoder.name || "",
                                        encoder_email: encoder.email || "",
                                      });
                                      setEncoderSearchOpen(false);
                                      setEncoderSearchQuery("");
                                    }}
                                    className={`flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm transition-colors hover:bg-slate-50 ${
                                      String(encoder.id) === newMilestone.encoder_id ? "bg-[#594fb6]/5 ring-1 ring-[#594fb6]/20" : ""
                                    }`}
                                  >
                                    <div className="h-7 w-7 shrink-0 rounded-full bg-[#594fb6]/10 flex items-center justify-center text-[11px] font-bold text-[#594fb6]">
                                      {encoder.name?.charAt(0)?.toUpperCase() || 'E'}
                                    </div>
                                    <div className="text-left min-w-0">
                                      <div className="font-medium text-slate-900 truncate">{encoder.name}</div>
                                      <div className="text-xs text-slate-400 truncate">{encoder.email}</div>
                                    </div>
                                  </button>
                                ))}
                              </div>
                            )}

                            {filteredTeachers.length > 0 && (
                              <div>
                                <div className="px-2 py-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                                  Teachers
                                </div>
                                {filteredTeachers.map((teacher) => (
                                  <button
                                    key={teacher.id}
                                    type="button"
                                    onClick={() => {
                                      setNewMilestone({
                                        ...newMilestone,
                                        encoder_id: String(teacher.id),
                                        encoder_name: teacher.name || "",
                                        encoder_email: teacher.email || "",
                                      });
                                      setEncoderSearchOpen(false);
                                      setEncoderSearchQuery("");
                                    }}
                                    className={`flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm transition-colors hover:bg-slate-50 ${
                                      String(teacher.id) === newMilestone.encoder_id ? "bg-[#594fb6]/5 ring-1 ring-[#594fb6]/20" : ""
                                    }`}
                                  >
                                    <div className="h-7 w-7 shrink-0 rounded-full bg-orange-500/10 flex items-center justify-center text-[11px] font-bold text-orange-600">
                                      {teacher.name?.charAt(0)?.toUpperCase() || 'T'}
                                    </div>
                                    <div className="text-left min-w-0">
                                      <div className="font-medium text-slate-900 truncate">{teacher.name}</div>
                                      <div className="text-xs text-slate-400 truncate">{teacher.email}</div>
                                    </div>
                                  </button>
                                ))}
                              </div>
                            )}

                            {filteredEncoders.length === 0 && filteredTeachers.length === 0 && (
                              <div className="p-6 text-center">
                                <Users className="h-8 w-8 mx-auto mb-2 text-slate-200" />
                                <p className="text-sm font-medium text-slate-500">No matching users</p>
                                <p className="text-xs text-slate-400 mt-0.5">
                                  {encoderSearchQuery ? `No results for "${encoderSearchQuery}"` : "No encoders or teachers found"}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="title">Title</Label>
                  <Input
                    id="title"
                    placeholder="e.g., Monthly Question Target"
                    value={newMilestone.title}
                    onChange={(e) => setNewMilestone({ ...newMilestone, title: e.target.value })}
                    required
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="description">Description (Optional)</Label>
                  <Textarea
                    id="description"
                    placeholder="Describe the milestone goal..."
                    value={newMilestone.description}
                    onChange={(e) => setNewMilestone({ ...newMilestone, description: e.target.value })}
                    rows={2}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label>Target Type</Label>
                    <Select
                      value={newMilestone.target_type}
                      onValueChange={(value) =>
                        setNewMilestone({ ...newMilestone, target_type: value as TargetType })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select target type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="questions">Questions</SelectItem>
                        <SelectItem value="exams">Exams</SelectItem>
                        <SelectItem value="quizzes">Quizzes</SelectItem>
                        <SelectItem value="students">Students</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="target_count">Target Count</Label>
                    <Input
                      id="target_count"
                      type="number"
                      min="1"
                      value={newMilestone.target_count}
                      onChange={(e) =>
                        setNewMilestone({ ...newMilestone, target_count: parseInt(e.target.value) || 0 })
                      }
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="start_date">Start Date</Label>
                    <Input
                      id="start_date"
                      type="date"
                      value={newMilestone.start_date}
                      onChange={(e) => setNewMilestone({ ...newMilestone, start_date: e.target.value, period_start: e.target.value })}
                      required
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="end_date">End Date</Label>
                    <Input
                      id="end_date"
                      type="date"
                      value={newMilestone.end_date}
                      onChange={(e) => setNewMilestone({ ...newMilestone, end_date: e.target.value, period_end: e.target.value })}
                      required
                    />
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isCreating} className="bg-[#594fb6] hover:bg-[#594fb6]/90">
                  {isCreating ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    "Create Milestone"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Edit Milestone Dialog */}
        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Edit Milestone</DialogTitle>
              <DialogDescription>
                Update the milestone details. Changes will take effect immediately.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleUpdateMilestone}>
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <Label>Assign To</Label>
                  <Select
                    value={editForm.encoder_id || undefined}
                    onValueChange={(value) => setEditForm({ ...editForm, encoder_id: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select a user..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectLabel>Encoders</SelectLabel>
                        {encoders.length === 0 && (
                          <SelectItem value="__no_encoders__" disabled>
                            No encoders available
                          </SelectItem>
                        )}
                        {encoders.map((encoder) => (
                          <SelectItem key={encoder.id} value={String(encoder.id)}>
                            {encoder.name} ({encoder.email})
                          </SelectItem>
                        ))}
                      </SelectGroup>
                      <SelectGroup>
                        <SelectLabel>Teachers</SelectLabel>
                        {teachers.length === 0 && (
                          <SelectItem value="__no_teachers__" disabled>
                            No teachers available
                          </SelectItem>
                        )}
                        {teachers.map((teacher) => (
                          <SelectItem key={teacher.id} value={String(teacher.id)}>
                            {teacher.name} ({teacher.email})
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit_title">Title</Label>
                  <Input
                    id="edit_title"
                    placeholder="e.g., Monthly Question Target"
                    value={editForm.title || ""}
                    onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                    required
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit_description">Description (Optional)</Label>
                  <Textarea
                    id="edit_description"
                    placeholder="Describe the milestone goal..."
                    value={editForm.description || ""}
                    onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                    rows={2}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label>Target Type</Label>
                    <Select
                      value={editForm.target_type || "questions"}
                      onValueChange={(value) =>
                        setEditForm({ ...editForm, target_type: value as TargetType })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select target type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="questions">Questions</SelectItem>
                        <SelectItem value="exams">Exams</SelectItem>
                        <SelectItem value="quizzes">Quizzes</SelectItem>
                        <SelectItem value="students">Students</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="edit_target_count">Target Count</Label>
                    <Input
                      id="edit_target_count"
                      type="number"
                      min="1"
                      value={editForm.target_count || 0}
                      onChange={(e) =>
                        setEditForm({ ...editForm, target_count: parseInt(e.target.value) || 0 })
                      }
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="edit_start_date">Start Date</Label>
                    <Input
                      id="edit_start_date"
                      type="date"
                      value={editForm.start_date || ""}
                      onChange={(e) => setEditForm({ ...editForm, start_date: e.target.value, period_start: e.target.value })}
                      required
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="edit_end_date">End Date</Label>
                    <Input
                      id="edit_end_date"
                      type="date"
                      value={editForm.end_date || ""}
                      onChange={(e) => setEditForm({ ...editForm, end_date: e.target.value, period_end: e.target.value })}
                      required
                    />
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isEditing} className="bg-[#594fb6] hover:bg-[#594fb6]/90">
                  {isEditing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    "Save Changes"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Card className="border-0 shadow-sm rounded-2xl">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">Active</p>
                <p className="text-2xl font-bold text-slate-900">{stats.active}</p>
              </div>
              <div className="p-2 bg-blue-100 rounded-xl">
                <Clock className="h-5 w-5 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm rounded-2xl">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">Completed</p>
                <p className="text-2xl font-bold text-slate-900">{stats.completed}</p>
              </div>
              <div className="p-2 bg-green-100 rounded-xl">
                <CheckCircle className="h-5 w-5 text-green-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm rounded-2xl">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">Failed</p>
                <p className="text-2xl font-bold text-slate-900">{stats.failed}</p>
              </div>
              <div className="p-2 bg-red-100 rounded-xl">
                <XCircle className="h-5 w-5 text-red-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm rounded-2xl">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">Total</p>
                <p className="text-2xl font-bold text-slate-900">{stats.total}</p>
              </div>
              <div className="p-2 bg-[#594fb6]/10 rounded-xl">
                <Target className="h-5 w-5 text-[#594fb6]" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <div className="mb-6">
        <Input
          placeholder="Search milestones..."
          value={searchQuery}
          onChange={(e) => handleSearch(e.target.value)}
          className="w-full sm:max-w-md"
        />
      </div>

      {/* Status Tabs */}
      <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as MilestoneStatus | "all")}>
        <div className="w-full overflow-x-auto pb-1">
        <TabsList className="inline-flex w-max min-w-full sm:min-w-0 gap-1">
          <TabsTrigger value="all" className="flex items-center gap-2 whitespace-nowrap">
            <Target className="h-4 w-4" />
            All ({milestones.length})
          </TabsTrigger>
          <TabsTrigger value="active" className="flex items-center gap-2 whitespace-nowrap">
            <Clock className="h-4 w-4" />
            Active ({stats.active})
          </TabsTrigger>
          <TabsTrigger value="completed" className="flex items-center gap-2 whitespace-nowrap">
            <CheckCircle className="h-4 w-4" />
            Completed ({stats.completed})
          </TabsTrigger>
          <TabsTrigger value="failed" className="flex items-center gap-2 whitespace-nowrap">
            <XCircle className="h-4 w-4" />
            Failed ({stats.failed})
          </TabsTrigger>
        </TabsList>
        </div>

        <TabsContent value="all" className="mt-6">
          <AdminDataTable
            title="All Milestones"
            description="All encoder milestones"
            columns={columns}
            data={paginatedData}
            loading={loading}
            error={error}
            pagination={{
              ...pagination,
              total,
              totalPages,
            }}
            onPageChange={(page) => setPagination({ ...pagination, page })}
            onSearch={handleSearch}
            searchPlaceholder="Search milestones..."
            onAdd={undefined}
            addLabel=""
            onDelete={handleDeleteMilestone}
            emptyMessage="No milestones found"
          />
        </TabsContent>

        <TabsContent value="active" className="mt-6">
          <AdminDataTable
            title="Active Milestones"
            description="Currently running milestones"
            columns={columns}
            data={paginatedData}
            loading={loading}
            error={error}
            pagination={{
              ...pagination,
              total,
              totalPages,
            }}
            onPageChange={(page) => setPagination({ ...pagination, page })}
            onSearch={handleSearch}
            searchPlaceholder="Search active milestones..."
            onAdd={undefined}
            addLabel=""
            onDelete={handleDeleteMilestone}
            emptyMessage="No active milestones"
          />
        </TabsContent>

        <TabsContent value="completed" className="mt-6">
          <AdminDataTable
            title="Completed Milestones"
            description="Successfully achieved milestones"
            columns={columns}
            data={paginatedData}
            loading={loading}
            error={error}
            pagination={{
              ...pagination,
              total,
              totalPages,
            }}
            onPageChange={(page) => setPagination({ ...pagination, page })}
            onSearch={handleSearch}
            searchPlaceholder="Search completed milestones..."
            onAdd={undefined}
            addLabel=""
            onDelete={handleDeleteMilestone}
            emptyMessage="No completed milestones"
          />
        </TabsContent>

        <TabsContent value="failed" className="mt-6">
          <AdminDataTable
            title="Failed Milestones"
            description="Missed target milestones"
            columns={columns}
            data={paginatedData}
            loading={loading}
            error={error}
            pagination={{
              ...pagination,
              total,
              totalPages,
            }}
            onPageChange={(page) => setPagination({ ...pagination, page })}
            onSearch={handleSearch}
            searchPlaceholder="Search failed milestones..."
            onAdd={undefined}
            addLabel=""
            onDelete={handleDeleteMilestone}
            emptyMessage="No failed milestones"
          />
        </TabsContent>
      </Tabs>
    </>
  );
}