"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, ArrowLeft } from "lucide-react";
import { teacherApi } from "@/lib/api";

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
                const catRes = await teacherApi.getCategories();
                setCategories(catRes.categories ?? catRes ?? []);
            } catch (err) {
                console.error("Failed to fetch categories:", err);
            }
        }
        fetchData();
    }, []);

    async function handleCreate() {
        if (!exam.exam_title || !exam.category_id || !exam.total_time) return;
        try {
            setCreating(true);
            const payload = {
                exam_title: exam.exam_title,
                category_id: parseInt(exam.category_id),
                total_time: parseInt(exam.total_time),
                password: exam.password || undefined,
                is_active: exam.is_active,
            };
            const res = await teacherApi.createExam(payload);
            // Redirect to the exam questions page to add questions
            window.location.href = `/teacher/exams/${res.id}/questions`;
        } catch (err) {
            console.error("Failed to create exam:", err);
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
                    <p className="text-slate-500 mt-1">Create a new exam. You can add questions after creating the exam.</p>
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
                                <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                        </select>
                        <Input
                            placeholder="Total Time (minutes) *"
                            type="number"
                            value={exam.total_time}
                            onChange={(e) => setExam({ ...exam, total_time: e.target.value })}
                            className="rounded-xl"
                        />
                        <Input
                            placeholder="Password (optional)"
                            value={exam.password}
                            onChange={(e) => setExam({ ...exam, password: e.target.value })}
                            className="rounded-xl"
                        />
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
