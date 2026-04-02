"use client";

import React, { useEffect, useState } from "react";
import { encoderApi, categoryApi, type Exam, type ExamCategory } from "@/lib/api";
import { AdminDataTable, type Column } from "@/components/admin/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, Loader2 } from "lucide-react";

export default function TeacherExamsPage() {
    const [exams, setExams] = useState<Exam[]>([]);
    const [categories, setCategories] = useState<ExamCategory[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [pagination, setPagination] = useState({
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 0,
    });

    // Create exam dialog state
    const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
    const [isCreating, setIsCreating] = useState(false);
    const [newExam, setNewExam] = useState({
        exam_title: "",
        description: "",
        category_id: 0 as number,
        password: "",
        total_time: 60,
    });

    const fetchExams = async (page = 1, search = "") => {
        try {
            setLoading(true);
            setError(null);

            const data = await encoderApi.getMyExams();

            let filteredData = data as Exam[];
            if (search) {
                filteredData = (data as Exam[]).filter(
                    (e: Exam) =>
                        e.exam_title.toLowerCase().includes(search.toLowerCase()) ||
                        e.id.toString().includes(search)
                );
            }

            const total = filteredData.length;
            const totalPages = Math.ceil(total / pagination.limit);
            const paginatedData = filteredData.slice(
                (page - 1) * pagination.limit,
                page * pagination.limit
            );

            setExams(paginatedData);
            setPagination({ page, limit: pagination.limit, total, totalPages });
        } catch (err: any) {
            console.error("Failed to fetch exams:", err);
            setError(err?.message || "Failed to load exams. Please try again.");
            setExams([]);
        } finally {
            setLoading(false);
        }
    };

    const fetchCategories = async () => {
        try {
            const data = await categoryApi.getAll();
            setCategories(data);
        } catch (err) {
            console.error("Failed to fetch categories:", err);
        }
    };

    useEffect(() => {
        fetchExams();
        fetchCategories();
    }, []);

    const handleSearch = (query: string) => {
        setSearchQuery(query);
        fetchExams(1, query);
    };

    const handlePageChange = (page: number) => {
        fetchExams(page, searchQuery);
    };

    const handleDelete = async (exam: Exam) => {
        if (!confirm(`Are you sure you want to delete "${exam.exam_title}"?`)) return;

        try {
            await encoderApi.deleteExam(exam.id);
            toast.success("Exam deleted");
            fetchExams(pagination.page, searchQuery);
        } catch (err) {
            toast.error("Failed to delete exam");
        }
    };

    const handleCreateExam = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!newExam.exam_title) {
            toast.error("Please enter an exam title");
            return;
        }

        if (!newExam.category_id) {
            toast.error("Please select a category");
            return;
        }

        if (newExam.total_time < 1) {
            toast.error("Total time must be at least 1 minute");
            return;
        }

        const checkIsRealExam = (categoryId: number) => {
            const cat = categories.find((c: ExamCategory) => c.id === categoryId);
            if (!cat) return false;
            const name = cat.name || cat.category_name || '';
            return name.toLowerCase() === 'real exam';
        };

        if (checkIsRealExam(newExam.category_id) && !newExam.password?.trim()) {
            toast.error("Password is required for Real Exam category.");
            return;
        }

        try {
            setIsCreating(true);
            await encoderApi.createExam(newExam);
            toast.success("Exam created successfully!");
            setIsCreateDialogOpen(false);
            setNewExam({
                exam_title: "",
                description: "",
                category_id: 0,
                password: "",
                total_time: 60,
            });
            fetchExams(pagination.page, searchQuery);
        } catch (err: any) {
            toast.error(err.message || "Failed to create exam");
        } finally {
            setIsCreating(false);
        }
    };

    const columns: Column<Exam>[] = [
        {
            key: "id",
            header: "ID",
            render: (e) => <span className="text-slate-500">#{e.id}</span>,
        },
        {
            key: "exam_title",
            header: "Title",
            render: (e) => (
                <div className="font-medium text-slate-900">{e.exam_title}</div>
            ),
        },

        {
            key: "total_time",
            header: "Duration",
            render: (e) => (
                <span className="text-slate-600">{e.total_time} min</span>
            ),
        },

        {
            key: "is_active",
            header: "Status",
            render: (e) => (
                <Badge className={e.is_active ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-700"}>
                    {e.is_active ? "Active" : "Inactive"}
                </Badge>
            ),
        },
        {
            key: "created_at",
            header: "Created",
            render: (e) => (
                <div className="text-slate-600">
                    {e.created_at ? new Date(e.created_at).toLocaleDateString() : "-"}
                </div>
            ),
        },
    ];

    return (
        <>
            <AdminDataTable
                title="My Exams"
                description="Manage exams you've created"
                columns={columns}
                data={exams}
                loading={loading}
                error={error}
                pagination={pagination}
                onPageChange={handlePageChange}
                onSearch={handleSearch}
                searchPlaceholder="Search exams..."
                onAdd={() => setIsCreateDialogOpen(true)}
                addLabel="Create Exam"
                onDelete={handleDelete}
                emptyMessage="No exams found"
            />

            {/* Create Exam Dialog */}
            <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
                <DialogTrigger asChild>
                    <Button className="ml-auto">
                        <Plus className="mr-2 h-4 w-4" />
                        Create Exam
                    </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Create New Exam</DialogTitle>
                        <DialogDescription>
                            Create a new exam with title, category, and duration.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleCreateExam}>
                        <div className="grid gap-4 py-4">
                            <div className="grid gap-2">
                                <Label htmlFor="exam_title">Exam Title</Label>
                                <Input
                                    id="exam_title"
                                    placeholder="Enter exam title"
                                    value={newExam.exam_title}
                                    onChange={(e) => setNewExam({ ...newExam, exam_title: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="description">Description (Optional)</Label>
                                <Input
                                    id="description"
                                    placeholder="Enter exam description"
                                    value={newExam.description}
                                    onChange={(e) => setNewExam({ ...newExam, description: e.target.value })}
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="category">Category</Label>
                                <select
                                    id="category"
                                    className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                    value={newExam.category_id}
                                    onChange={(e) => setNewExam({ ...newExam, category_id: Number(e.target.value) })}
                                    required
                                >
                                    <option value={0}>Select a category</option>
                                    {categories.map((cat) => (
                                        <option key={cat.id} value={cat.id}>
                                            {cat.category_name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            {(() => {
                                const cat = categories.find((c: ExamCategory) => c.id === newExam.category_id);
                                const name = cat ? (cat.name || cat.category_name || '').toLowerCase() : '';
                                if (name === "real exam") {
                                    return (
                                        <div className="grid gap-2">
                                            <Label htmlFor="password">
                                                Password <span className="text-red-500"> *</span>
                                            </Label>
                                            <Input
                                                id="password"
                                                type="password"
                                                placeholder="Required for real exams"
                                                value={newExam.password || ""}
                                                onChange={(e) => setNewExam({ ...newExam, password: e.target.value })}
                                                required
                                            />
                                            <p className="text-xs text-slate-500">
                                                Required for Real Exam category.
                                            </p>
                                        </div>
                                    );
                                }
                                return null;
                            })()}
                            <div className="grid gap-4">
                                <div className="grid gap-2">
                                    <Label htmlFor="total_time">Total Time (min)</Label>
                                    <Input
                                        id="total_time"
                                        type="number"
                                        min={1}
                                        value={newExam.total_time}
                                        onChange={(e) => setNewExam({ ...newExam, total_time: Number(e.target.value) })}
                                        required
                                    />
                                </div>
                            </div>
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={isCreating}>
                                {isCreating ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        Creating...
                                    </>
                                ) : (
                                    "Create Exam"
                                )}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
