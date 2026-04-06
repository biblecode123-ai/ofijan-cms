"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, ArrowLeft } from "lucide-react";
import { teacherApi } from "@/lib/api";
import { toast } from "sonner";

export default function TeacherCreateExamPage() {
    const [creating, setCreating] = useState(false);
    const [categories, setCategories] = useState<any[]>([]);
    const [exam, setExam] = useState({
        exam_title: "",
        category_id: "",
        total_time: "60",
        password: "",
        is_active: true,
    });

    useEffect(() => {
        async function fetchData() {
            try {
                console.log('[Teacher Create Exam] Fetching categories...');
                const catRes = await teacherApi.getCategories();
                console.log('[Teacher Create Exam] Categories response:', catRes);
                
                const allCategories = catRes.categories ?? catRes ?? [];
                console.log('[Teacher Create Exam] All categories:', allCategories);
                
                // Filter for Real Exam category only
                const realExamCategories = allCategories.filter((c: any) => {
                    const name = c.name || c.category_name || "";
                    const isRealExam = name.toLowerCase() === "real exam";
                    console.log(`[Teacher Create Exam] Category "${name}" isRealExam:`, isRealExam);
                    return isRealExam;
                });
                
                console.log('[Teacher Create Exam] Real exam categories:', realExamCategories);
                setCategories(realExamCategories);
                
                // If no real exam category exists, show error
                if (realExamCategories.length === 0) {
                    console.error('[Teacher Create Exam] No Real Exam category found');
                    toast.error("No Real Exam category available. Please contact administrator.");
                }
            } catch (err: any) {
                console.error("[Teacher Create Exam] Failed to fetch categories:", err);
                toast.error(err?.message || "Failed to load categories. Please try again.");
                
                // Fallback: Try to create a mock Real Exam category for development
                const mockRealExamCategory = {
                    id: 1,
                    name: "Real Exam",
                    category_name: "Real Exam",
                    is_active: true
                };
                setCategories([mockRealExamCategory]);
                console.log('[Teacher Create Exam] Using mock Real Exam category for development');
            }
        }
        fetchData();
    }, []);

    const isRealExamCategory = () => {
        const cat = categories.find((c: any) => c.id === parseInt(exam.category_id));
        if (!cat) return false;
        const name = cat.name || cat.category_name || "";
        return name.toLowerCase() === "real exam";
    };

    async function handleCreate() {
        console.log('[Teacher Create Exam] Create exam button clicked');
        console.log('[Teacher Create Exam] Current exam data:', exam);
        
        if (!exam.exam_title || !exam.category_id || !exam.total_time) {
            toast.error("Please fill in all required fields");
            return;
        }

        // Verify that selected category is Real Exam
        if (!isRealExamCategory()) {
            toast.error("Teachers can only create Real Exams");
            return;
        }

        if (isRealExamCategory() && !exam.password?.trim()) {
            toast.error("Password is required for Real Exam category");
            return;
        }

        try {
            setCreating(true);
            console.log('[Teacher Create Exam] Creating exam with payload:', {
                exam_title: exam.exam_title,
                category_id: parseInt(exam.category_id),
                total_time: parseInt(exam.total_time),
                password: exam.password || undefined,
                is_active: exam.is_active,
                questions: [],
            });
            
            const res = await teacherApi.createExam({
                exam_title: exam.exam_title,
                category_id: parseInt(exam.category_id),
                total_time: parseInt(exam.total_time),
                password: exam.password || undefined,
                is_active: exam.is_active,
                questions: [],
            });
            
            console.log('[Teacher Create Exam] Exam created successfully:', res);
            toast.success("Exam created successfully!");
            
            // Redirect to questions page
            if (res?.id) {
                window.location.href = `/teacher/exams/${res.id}/questions`;
            } else {
                toast.error("Invalid response from server");
            }
        } catch (err: any) {
            console.error("[Teacher Create Exam] Failed to create exam:", err);
            
            // Handle specific error messages
            let errorMessage = "Failed to create exam";
            if (err?.message) {
                if (err.message.includes("Unauthenticated")) {
                    errorMessage = "You are not logged in. Please login again.";
                } else if (err.message.includes("Unauthorized")) {
                    errorMessage = "You don't have permission to create exams.";
                } else {
                    errorMessage = err.message;
                }
            }
            
            toast.error(errorMessage);
        } finally {
            setCreating(false);
        }
    }

    return (
        <div className="space-y-6 p-4 md:p-6 lg:p-8 animate-in fade-in duration-500">
            <div className="flex items-center gap-4">
                <Button variant="ghost" size="icon" onClick={() => (window.location.href = "/teacher/exams")}>
                    <ArrowLeft className="h-5 w-5" />
                </Button>
                <div>
                    <h1 className="text-3xl font-bold text-slate-900">Create Exam</h1>
                    <p className="text-slate-500 mt-1">Create a new Real Exam. You can add questions after creating the exam.</p>
                </div>
            </div>

            {/* Exam Details */}
            <Card className="border-0 shadow-sm rounded-2xl">
                <CardHeader>
                    <CardTitle className="text-lg font-bold text-slate-900">Exam Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Input
                            placeholder="Exam Title *"
                            value={exam.exam_title}
                            onChange={(e) => setExam({ ...exam, exam_title: e.target.value })}
                            className="rounded-xl"
                        />
                        <select
                            className="w-full p-2 border rounded-xl"
                            value={exam.category_id}
                            onChange={(e) => setExam({ ...exam, category_id: e.target.value })}
                        >
                            <option value="">Select Category *</option>
                            {categories.map((c: any) => (
                                <option key={c.id} value={c.id}>
                                    {c.name || c.category_name}
                                </option>
                            ))}
                        </select>
                        <Input
                            placeholder="Total Time (minutes) *"
                            type="number"
                            value={exam.total_time}
                            onChange={(e) => setExam({ ...exam, total_time: e.target.value })}
                            className="rounded-xl"
                        />
                        {isRealExamCategory() && (
                            <Input
                                placeholder="Password *"
                                type="password"
                                value={exam.password}
                                onChange={(e) => setExam({ ...exam, password: e.target.value })}
                                className="rounded-xl"
                            />
                        )}
                    </div>
                </CardContent>
            </Card>

            <div className="flex gap-2">
                <Button
                    className="bg-[#4F46E5] hover:bg-[#4F46E5]/90 rounded-xl font-semibold shadow-md gap-2"
                    onClick={handleCreate}
                    disabled={creating || !exam.exam_title || !exam.category_id}
                >
                    {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    Create Exam
                </Button>
                <Button variant="outline" className="rounded-xl" onClick={() => (window.location.href = "/teacher/exams")}>
                    Cancel
                </Button>
            </div>
        </div>
    );
}
