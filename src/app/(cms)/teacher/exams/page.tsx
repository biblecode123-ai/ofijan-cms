"use client";

import React, { useEffect, useMemo, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import {
    FileText,
    Plus,
    Search,
    Loader2,
    Edit,
    Trash2,
    Eye,
    Users,
    FileQuestion,
    AlertCircle,
} from "lucide-react";
import { teacherApi, examApi } from "@/lib/api";
import { buildQuestionCountBuckets, getExamQuestionCount, matchesQuestionTab } from "@/lib/exam-count-buckets";
import { QuestionCountFilter } from "@/components/charts/question-count-filter";
import { JumpToGapButton } from "@/components/charts/jump-to-gap-button";

// recharts (~500KB) lives in a separate chunk — it only loads when the chart
// actually renders, so it is not part of the page's initial bundle.
const QuestionCountBarChart = dynamic(
    () => import("@/components/charts/question-count-bar-chart").then((m) => m.QuestionCountBarChart),
    {
        ssr: false,
        loading: () => (
            <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-4">
                <div className="h-4 w-48 bg-slate-100 rounded animate-pulse mb-2" />
                <div className="h-[180px] bg-slate-50 rounded animate-pulse" />
            </div>
        ),
    }
);

interface Exam {
    id: number;
    exam_title: string;
    is_active: boolean;
    total_time: number;
    exam_questions_count: number;
    exam_attempts_count: number;
    created_at: string;
    category?: { id: number; name: string; slug: string };
    department?: { id: number; name: string };
}

export default function TeacherExamsPage() {
    const router = useRouter();
    const [exams, setExams] = useState<Exam[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [filterStatus, setFilterStatus] = useState<string>("all");
    // Question-count tab — mirrors the admin exam list so teachers can spot thin exams.
    const [questionTab, setQuestionTab] = useState<string>("all");

    // Question-count bucket summary for the bar chart (shared bucket logic with
    // the admin/encoder exam lists). Unknown counts stay out of the buckets.
    const { questionBucketData, unknownCountExams } = useMemo(
        () => buildQuestionCountBuckets(exams),
        [exams]
    );

    // Scroll target for the "Jump to largest gap" action — the exam table below.
    const examsTableRef = useRef<HTMLDivElement>(null);

    // Select the bucket the JumpToGapButton flagged and scroll the table into
    // view so the follow-up work (building out thin exams) starts immediately.
    const handleJumpToGap = (tabValue: string) => {
        setQuestionTab(tabValue);
        requestAnimationFrame(() => {
            examsTableRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
    };

    useEffect(() => {
        fetchExams();
    }, []);

    async function fetchExams() {
        try {
            setLoading(true);
            
            let allExams: Exam[] = [];
            let teacherExams: Exam[] = [];
            let fetchError = null;
            
            // Try primary endpoint: /teacher/exams
            try {
                const res = await teacherApi.getExams(1, 50);
                
                const list = res.data ?? res.exams ?? res ?? [];
                teacherExams = Array.isArray(list) ? list : [];
            } catch (primaryErr: any) {
                console.warn('[Teacher Exams] Primary endpoint failed:', primaryErr);
                fetchError = primaryErr;
                
                // Fallback: Try to get ALL exams from the admin endpoint and filter client-side
                // This endpoint does NOT filter by is_active on the backend,
                // so it returns the complete exam set.
                try {
                    allExams = (await examApi.getAllNoPagination()) as any;
                    
                    // Filter exams to this teacher's own
                    const userStr = typeof window !== 'undefined' ? localStorage.getItem('user') : null;
                    const user = userStr ? JSON.parse(userStr) : null;
                    const userId = user?.id;
                    teacherExams = allExams.filter((exam: any) =>
                        exam.creator_id === userId || exam.teacher_id === userId
                    );
                } catch (fallbackErr: any) {
                    console.error('[Teacher Exams] Fallback also failed:', fallbackErr);
                }
            }
            
            setExams(teacherExams);
            
            // Show appropriate message if we had to use fallback or if both failed
            if (fetchError && teacherExams.length === 0) {
                // Both primary and fallback failed
                toast.error("Failed to load exams. Please check your connection and try again.");
            } else if (fetchError && teacherExams.length > 0) {
                // Used fallback successfully
            }
        } catch (err: any) {
            console.error("[Teacher Exams] Unexpected error:", err);
            toast.error("An unexpected error occurred. Please try again.");
            setExams([]);
        } finally {
            setLoading(false);
        }
    }

    async function handleDelete(id: number) {
        if (!confirm("Are you sure you want to delete this exam? This action cannot be undone.")) return;
        try {
            await teacherApi.deleteExam(id);
            toast.success("Exam deleted successfully");
            setExams((prev) => prev.filter((e) => e.id !== id));
        } catch (err: any) {
            console.error("[Teacher Exams] Failed to delete exam:", err);
            
            // Handle 500 errors gracefully
            if (err.message?.includes('500') || err.status === 500) {
                toast.error("Unable to delete exam. Backend server may be experiencing issues.");
            } else if (err.message?.includes("Unauthorized")) {
                toast.error("You don't have permission to delete this exam.");
            } else {
                toast.error("Failed to delete exam. Please try again.");
            }
        }
    }

    const filteredExams = exams.filter((exam) => {
        const matchesSearch = exam.exam_title.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesStatus =
            filterStatus === "all" ||
            (filterStatus === "active" && exam.is_active) ||
            (filterStatus === "inactive" && !exam.is_active);
        const matchesQuestions = matchesQuestionTab(getExamQuestionCount(exam), questionTab);
        return matchesSearch && matchesStatus && matchesQuestions;
    });

    const formatDate = (dateString: string) => {
        try {
            return new Date(dateString).toLocaleDateString();
        } catch {
            return "Unknown";
        }
    };

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center bg-[#F8FAFC]">
                <div className="flex flex-col items-center gap-3">
                    <Loader2 className="h-10 w-10 animate-spin text-[#4F46E5]" />
                    <p className="text-sm font-medium text-slate-500">Loading exams...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6 p-4 md:p-6 lg:p-8 animate-in fade-in duration-500">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900">Exam Management</h1>
                    <p className="text-slate-500 mt-1">Create and manage your exams</p>
                </div>
                <Button
                    className="bg-[#4F46E5] hover:bg-[#4F46E5]/90 rounded-xl font-semibold shadow-md gap-2"
                    onClick={() => router.push("/teacher/exams/create")}
                >
                    <Plus className="h-4 w-4" />
                    New Exam
                </Button>
            </div>

            {/* Question-Count Distribution Chart — spot thin exams at a glance */}
            <QuestionCountBarChart
                buckets={questionBucketData}
                activeTab={questionTab}
                unknownCount={unknownCountExams}
                onSelectBucket={(tabValue) => setQuestionTab(tabValue)}
                actions={<JumpToGapButton buckets={questionBucketData} onJump={handleJumpToGap} />}
            />

            {/* Filters */}
            <Card className="border-0 shadow-sm rounded-2xl">
                <CardContent className="p-4">
                    <div className="flex flex-col md:flex-row gap-4">
                        <div className="flex-1">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
                                <Input
                                    placeholder="Search exams..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="pl-10 rounded-xl"
                                />
                            </div>
                        </div>
                        <div className="flex gap-2">
                            {["all", "active", "inactive"].map((status) => (
                                <Button
                                    key={status}
                                    variant={filterStatus === status ? "default" : "outline"}
                                    size="sm"
                                    onClick={() => setFilterStatus(status)}
                                    className="rounded-lg capitalize"
                                >
                                    {status}
                                </Button>
                            ))}
                        </div>
                    </div>
                    {/* Question-count filter row */}
                    <div className="mt-4 pt-4 border-t border-slate-100">
                        <QuestionCountFilter value={questionTab} onChange={setQuestionTab} />
                    </div>
                </CardContent>
            </Card>

            {/* Exams List */}
            <div ref={examsTableRef} className="scroll-mt-4">
            <Card className="border-0 shadow-sm rounded-2xl overflow-hidden">
                <CardHeader className="bg-white border-b border-slate-50">
                    <CardTitle className="text-lg font-bold text-slate-900">
                        Exams ({filteredExams.length})
                    </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                    {filteredExams.length > 0 ? (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="bg-slate-50/50 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                                        <th className="py-4 px-6 text-left">Exam Title</th>
                                        <th className="py-4 px-6 text-left">Category</th>
                                        <th className="py-4 px-6 text-left">Department</th>
                                        <th className="py-4 px-6 text-left">Status</th>
                                        <th className="py-4 px-6 text-right">Questions</th>
                                        <th className="py-4 px-6 text-right">Duration</th>
                                        <th className="py-4 px-6 text-right">Attempts</th>
                                        <th className="py-4 px-6 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredExams.map((exam) => (
                                        <tr key={exam.id} className="hover:bg-slate-50/50 transition-colors group">
                                            <td className="py-4 px-6">
                                                <span 
                                                    className="font-semibold text-slate-900 group-hover:text-[#4F46E5] transition-colors cursor-pointer"
                                                    onClick={() => router.push(`/teacher/exams/${exam.id}`)}
                                                >
                                                    {exam.exam_title}
                                                </span>
                                            </td>
                                            <td className="py-4 px-6 text-slate-500">
                                                {exam.category?.name ?? "-"}
                                            </td>
                                            <td className="py-4 px-6 text-slate-500">
                                                {exam.department?.name ?? "-"}
                                            </td>
                                            <td className="py-4 px-6">
                                                {exam.is_active ? (
                                                    <Badge className="bg-green-100 text-green-700">Active</Badge>
                                                ) : (
                                                    <Badge className="bg-gray-100 text-gray-700">Inactive</Badge>
                                                )}
                                            </td>
                                            <td className="py-4 px-6 text-right text-slate-500 font-medium">
                                                {exam.exam_questions_count}
                                            </td>
                                            <td className="py-4 px-6 text-right text-slate-500 font-medium">
                                                {exam.total_time} min
                                            </td>
                                            <td className="py-4 px-6 text-right text-slate-500 font-medium">
                                                {exam.exam_attempts_count}
                                            </td>
                                            <td className="py-4 px-6 text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8 text-slate-400 hover:text-[#4F46E5]"
                                                        onClick={() => router.push(`/teacher/exams/${exam.id}`)}
                                                    >
                                                        <Eye className="h-4 w-4" />
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8 text-slate-400 hover:text-[#4F46E5]"
                                                        onClick={() => router.push(`/teacher/exams/${exam.id}/edit`)}
                                                    >
                                                        <Edit className="h-4 w-4" />
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8 text-slate-400 hover:text-[#4F46E5]"
                                                        onClick={() => router.push(`/teacher/exams/${exam.id}/questions`)}
                                                    >
                                                        <FileQuestion className="h-4 w-4" />
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8 text-slate-400 hover:text-[#4F46E5]"
                                                        onClick={() => router.push(`/teacher/exams/${exam.id}/assign`)}
                                                    >
                                                        <Users className="h-4 w-4" />
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8 text-slate-400 hover:text-red-500"
                                                        onClick={() => handleDelete(exam.id)}
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="flex flex-col h-48 items-center justify-center text-slate-400 gap-2">
                            <div className="p-4 rounded-full bg-slate-50">
                                <FileText className="h-6 w-6 opacity-20" />
                            </div>
                            <p className="text-sm font-medium">No exams found.</p>
                        </div>
                    )}
                </CardContent>
            </Card>
            </div>
        </div>
    );
}
