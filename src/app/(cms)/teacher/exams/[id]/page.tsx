"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { teacherApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
    ChevronLeft,
    FileQuestion,
    Users,
    Clock,
    Calendar,
    Edit,
    Trash2,
    Play,
    BarChart,
    PlayCircle,
    StopCircle,
    Archive,
    XCircle,
    Timer,
} from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface Exam {
    id: number;
    exam_title: string;
    category_id: number;
    department_id?: number;
    total_time: number;
    password?: string;
    is_active: boolean;
    created_at: string;
    questions_count: number;
    attempts_count?: number;
    category?: {
        id: number;
        name: string;
        category_name: string;
    };
    department?: {
        id: number;
        name: string;
    };
    lifecycle_status?: string;
    lifecycle_changed_at?: string;
}

const LIFECYCLE_LABELS: Record<string, string> = {
    draft: "Draft",
    ready: "Ready",
    started: "Started",
    completed: "Completed",
    cancelled: "Cancelled",
    archived: "Archived",
};

const LIFECYCLE_TONES: Record<string, string> = {
    draft: "bg-slate-100 text-slate-700",
    ready: "bg-blue-100 text-blue-700",
    started: "bg-green-100 text-green-700",
    completed: "bg-purple-100 text-purple-700",
    cancelled: "bg-red-100 text-red-700",
    archived: "bg-gray-100 text-gray-700",
};

const LIFECYCLE_TRANSITIONS: Record<string, string[]> = {
    draft: ["ready"],
    ready: ["started", "draft", "cancelled"],
    started: ["completed", "cancelled"],
    completed: ["archived"],
    cancelled: ["archived"],
    archived: [],
};

export default function TeacherExamDetailPage() {
    const params = useParams();
    const router = useRouter();
    const examId = Number(params.id);

    const [exam, setExam] = useState<Exam | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [statusDialogOpen, setStatusDialogOpen] = useState(false);
    const [targetStatus, setTargetStatus] = useState<string>("");
    const [statusReason, setStatusReason] = useState("");
    const [updatingStatus, setUpdatingStatus] = useState(false);
    const [extendDialogOpen, setExtendDialogOpen] = useState(false);
    const [extendMinutes, setExtendMinutes] = useState<number>(15);
    const [extendReason, setExtendReason] = useState("");
    const [extendAllActive, setExtendAllActive] = useState(true);
    const [extending, setExtending] = useState(false);

    useEffect(() => {
        fetchExam();
    }, [examId]);

    async function fetchExam() {
        try {
            setLoading(true);
            const examData = await teacherApi.getExam(examId);
            // The teacher endpoints answer with { exam: {...} }.
            setExam((examData as any)?.exam ?? examData);
        } catch (err: any) {
            console.error("Failed to fetch exam:", err);
            setError(err.message || "Failed to load exam");
        } finally {
            setLoading(false);
        }
    }

    async function handleDelete() {
        if (!confirm("Are you sure you want to delete this exam? This action cannot be undone.")) {
            return;
        }
        
        try {
            await teacherApi.deleteExam(examId);
            router.push("/teacher/exams");
        } catch (err: any) {
            console.error("Failed to delete exam:", err);
            alert(err.message || "Failed to delete exam");
        }
    }

    async function handleStatusChange() {
        if (!targetStatus || !exam) return;
        try {
            setUpdatingStatus(true);
            await teacherApi.updateExamStatus(examId, targetStatus);
            toast.success(`Exam status changed to ${LIFECYCLE_LABELS[targetStatus] || targetStatus}`);
            setStatusDialogOpen(false);
            setTargetStatus("");
            setStatusReason("");
            fetchExam();
        } catch (err: any) {
            console.error("Failed to update status:", err);
            toast.error(err.message || "Failed to update exam status");
        } finally {
            setUpdatingStatus(false);
        }
    }

    async function handleExtendTime() {
        if (!exam || extendMinutes < 1) return;
        try {
            setExtending(true);
            await teacherApi.extendExamTime(examId, {
                additional_minutes: extendMinutes,
                reason: extendReason || undefined,
                all_active: extendAllActive,
            });
            toast.success(`Time extended by ${extendMinutes} minute(s)`);
            setExtendDialogOpen(false);
            setExtendMinutes(15);
            setExtendReason("");
        } catch (err: any) {
            console.error("Failed to extend time:", err);
            toast.error(err.message || "Failed to extend exam time");
        } finally {
            setExtending(false);
        }
    }

    const currentStatus = exam?.lifecycle_status || "draft";
    const allowedTransitions = LIFECYCLE_TRANSITIONS[currentStatus] || [];

    const formatDate = (dateString: string) => {
        try {
            return new Date(dateString).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        } catch {
            return "Unknown";
        }
    };

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center bg-[#F8FAFC]">
                <div className="flex flex-col items-center gap-3">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#4F46E5]"></div>
                    <p className="text-sm font-medium text-slate-500">Loading exam details...</p>
                </div>
            </div>
        );
    }

    if (error || !exam) {
        return (
            <div className="flex h-screen items-center justify-center bg-[#F8FAFC]">
                <div className="text-center">
                    <div className="text-red-500 mb-4">
                        <FileQuestion className="h-16 w-16 mx-auto" />
                    </div>
                    <h2 className="text-xl font-semibold text-slate-900 mb-2">Exam Not Found</h2>
                    <p className="text-slate-500 mb-6">{error || "The exam you're looking for doesn't exist or you don't have permission to view it."}</p>
                    <Button onClick={() => router.push("/teacher/exams")}>
                        <ChevronLeft className="h-4 w-4 mr-2" />
                        Back to Exams
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6 p-4 md:p-6 lg:p-8 animate-in fade-in duration-500">
            {/* Header */}
            <div className="flex items-center gap-4">
                <Button
                    variant="outline"
                    size="icon"
                    onClick={() => router.push("/teacher/exams")}
                >
                    <ChevronLeft className="h-4 w-4" />
                </Button>
                <div>
                    <h1 className="text-3xl font-bold text-slate-900">Exam Details</h1>
                    <p className="text-slate-500 mt-1">View and manage exam information</p>
                </div>
            </div>

            {/* Exam Overview Card */}
            <Card className="border-0 shadow-sm rounded-2xl">
                <CardHeader>
                    <div className="flex items-start justify-between">
                        <div>
                            <CardTitle className="text-2xl font-bold text-slate-900 mb-2">
                                {exam.exam_title}
                            </CardTitle>
                            <div className="flex items-center gap-3">
                                <Badge className={exam.is_active ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-700"}>
                                    {exam.is_active ? "Active" : "Inactive"}
                                </Badge>
                                <Badge variant="outline" className="capitalize">
                                    {exam.category?.name || "Real Exam"}
                                </Badge>
                                {exam.department && (
                                    <Badge variant="outline" className="capitalize">
                                        {exam.department.name}
                                    </Badge>
                                )}
                                {exam.lifecycle_status && (
                                    <Badge className={LIFECYCLE_TONES[exam.lifecycle_status] || "bg-slate-100 text-slate-700"}>
                                        {LIFECYCLE_LABELS[exam.lifecycle_status] || exam.lifecycle_status}
                                    </Badge>
                                )}
                            </div>
                        </div>
                        <div className="flex gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setStatusDialogOpen(true)}
                                disabled={allowedTransitions.length === 0}
                            >
                                <PlayCircle className="h-4 w-4 mr-2" />
                                Lifecycle
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setExtendDialogOpen(true)}
                            >
                                <Timer className="h-4 w-4 mr-2" />
                                Extend Time
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => router.push(`/teacher/exams/${examId}/edit`)}
                            >
                                <Edit className="h-4 w-4 mr-2" />
                                Edit
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => router.push(`/teacher/exams/${examId}/questions`)}
                            >
                                <FileQuestion className="h-4 w-4 mr-2" />
                                Questions
                            </Button>
                            <Button
                                variant="destructive"
                                size="sm"
                                onClick={handleDelete}
                            >
                                <Trash2 className="h-4 w-4 mr-2" />
                                Delete
                            </Button>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="space-y-6">
                    {/* Lifecycle Status */}
                    {exam.lifecycle_status && (
                        <div className="bg-slate-50 rounded-xl p-4">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm text-slate-500 mb-1">Lifecycle Status</p>
                                    <div className="flex items-center gap-2">
                                        <Badge className={cn(LIFECYCLE_TONES[exam.lifecycle_status] || "bg-slate-100 text-slate-700", "px-3 py-1 text-sm")}>
                                            {LIFECYCLE_LABELS[exam.lifecycle_status] || exam.lifecycle_status}
                                        </Badge>
                                        {exam.lifecycle_changed_at && (
                                            <span className="text-xs text-slate-400">
                                                Changed {formatDate(exam.lifecycle_changed_at)}
                                            </span>
                                        )}
                                    </div>
                                </div>
                                {allowedTransitions.length > 0 && (
                                    <div className="text-right">
                                        <p className="text-xs text-slate-500 mb-1">Available Transitions</p>
                                        <div className="flex flex-wrap gap-1 justify-end">
                                            {allowedTransitions.map((status) => (
                                                <Badge key={status} variant="outline" className="text-xs capitalize">
                                                    {LIFECYCLE_LABELS[status] || status}
                                                </Badge>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Exam Stats */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="bg-slate-50 rounded-xl p-4">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-blue-100 rounded-lg">
                                    <FileQuestion className="h-5 w-5 text-blue-600" />
                                </div>
                                <div>
                                    <p className="text-sm text-slate-500">Questions</p>
                                    <p className="text-2xl font-bold text-slate-900">{exam.questions_count || 0}</p>
                                </div>
                            </div>
                        </div>
                        <div className="bg-slate-50 rounded-xl p-4">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-green-100 rounded-lg">
                                    <Clock className="h-5 w-5 text-green-600" />
                                </div>
                                <div>
                                    <p className="text-sm text-slate-500">Duration</p>
                                    <p className="text-2xl font-bold text-slate-900">{exam.total_time} min</p>
                                </div>
                            </div>
                        </div>
                        <div className="bg-slate-50 rounded-xl p-4">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-purple-100 rounded-lg">
                                    <Users className="h-5 w-5 text-purple-600" />
                                </div>
                                <div>
                                    <p className="text-sm text-slate-500">Attempts</p>
                                    <p className="text-2xl font-bold text-slate-900">{exam.attempts_count || 0}</p>
                                </div>
                            </div>
                        </div>
                        <div className="bg-slate-50 rounded-xl p-4">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-orange-100 rounded-lg">
                                    <Calendar className="h-5 w-5 text-orange-600" />
                                </div>
                                <div>
                                    <p className="text-sm text-slate-500">Created</p>
                                    <p className="text-sm font-bold text-slate-900">{formatDate(exam.created_at)}</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Quick Actions */}
                    <div className="border-t pt-6">
                        <h3 className="text-lg font-semibold text-slate-900 mb-4">Quick Actions</h3>
                        <div className="flex flex-wrap gap-3">
                            <Button
                                className="bg-[#4F46E5] hover:bg-[#4F46E5]/90"
                                onClick={() => router.push(`/teacher/exams/${examId}/questions`)}
                            >
                                <FileQuestion className="h-4 w-4 mr-2" />
                                Manage Questions
                            </Button>
                            <Button
                                variant="outline"
                                onClick={() => router.push(`/teacher/exams/${examId}/questions/create`)}
                            >
                                <FileQuestion className="h-4 w-4 mr-2" />
                                Add Question
                            </Button>
                            <Button
                                variant="outline"
                                onClick={() => router.push(`/teacher/exams/${examId}/assign`)}
                            >
                                <Users className="h-4 w-4 mr-2" />
                                Assign to Students
                            </Button>
                            <Button
                                variant="outline"
                                onClick={() => router.push(`/teacher/exams/${examId}/results`)}
                            >
                                <BarChart className="h-4 w-4 mr-2" />
                                View Results
                            </Button>
                            {exam.is_active && (
                                <Button
                                    variant="outline"
                                    onClick={() => {
                                        // Copy exam link or start exam functionality
                                        if (typeof window !== 'undefined') {
                                            const examUrl = `${window.location.origin}/exam/${examId}`;
                                            navigator.clipboard.writeText(examUrl);
                                            alert("Exam link copied to clipboard!");
                                        }
                                    }}
                                >
                                    <Play className="h-4 w-4 mr-2" />
                                    Copy Exam Link
                                </Button>
                            )}
                            {allowedTransitions.length > 0 && (
                                <Button
                                    variant="outline"
                                    onClick={() => setStatusDialogOpen(true)}
                                >
                                    <PlayCircle className="h-4 w-4 mr-2" />
                                    Change Lifecycle
                                </Button>
                            )}
                            <Button
                                variant="outline"
                                onClick={() => setExtendDialogOpen(true)}
                            >
                                <Timer className="h-4 w-4 mr-2" />
                                Extend Time
                            </Button>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Lifecycle Status Dialog */}
            <Dialog open={statusDialogOpen} onOpenChange={setStatusDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Change Exam Lifecycle Status</DialogTitle>
                        <DialogDescription>
                            Current status: <strong>{LIFECYCLE_LABELS[currentStatus] || currentStatus}</strong>.
                            Select the new status from the allowed transitions.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="space-y-2">
                            <Label htmlFor="status-select">New Status</Label>
                            <Select value={targetStatus} onValueChange={setTargetStatus}>
                                <SelectTrigger id="status-select">
                                    <SelectValue placeholder="Select a status..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {allowedTransitions.map((status) => (
                                        <SelectItem key={status} value={status}>
                                            {LIFECYCLE_LABELS[status] || status}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="status-reason">Reason (optional)</Label>
                            <Input
                                id="status-reason"
                                value={statusReason}
                                onChange={(e) => setStatusReason(e.target.value)}
                                placeholder="e.g. Exam window closed"
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setStatusDialogOpen(false)}
                            disabled={updatingStatus}
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={handleStatusChange}
                            disabled={!targetStatus || updatingStatus}
                        >
                            {updatingStatus ? "Updating..." : "Update Status"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Extend Time Dialog */}
            <Dialog open={extendDialogOpen} onOpenChange={setExtendDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Extend Exam Time</DialogTitle>
                        <DialogDescription>
                            Add extra time to active Real Exam attempts for this exam.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="space-y-2">
                            <Label htmlFor="extend-minutes">Additional Minutes</Label>
                            <Input
                                id="extend-minutes"
                                type="number"
                                min="1"
                                max="120"
                                value={extendMinutes}
                                onChange={(e) => setExtendMinutes(parseInt(e.target.value) || 1)}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="extend-reason">Reason (optional)</Label>
                            <Input
                                id="extend-reason"
                                value={extendReason}
                                onChange={(e) => setExtendReason(e.target.value)}
                                placeholder="e.g. Technical issue during exam"
                            />
                        </div>
                        <div className="flex items-center space-x-2">
                            <input
                                type="checkbox"
                                id="extend-all-active"
                                checked={extendAllActive}
                                onChange={(e) => setExtendAllActive(e.target.checked)}
                                className="rounded"
                            />
                            <Label htmlFor="extend-all-active" className="text-sm">
                                Apply to all active attempts
                            </Label>
                        </div>
                        <p className="text-xs text-slate-500">
                            {extendAllActive
                                ? "Time will be extended for every student currently taking this exam."
                                : "You will be prompted to select a specific attempt."}
                        </p>
                    </div>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setExtendDialogOpen(false)}
                            disabled={extending}
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={handleExtendTime}
                            disabled={extendMinutes < 1 || extending}
                        >
                            {extending ? "Extending..." : "Extend Time"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
